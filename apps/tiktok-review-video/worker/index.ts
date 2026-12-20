import { Worker } from "bullmq";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db } from "../src/db";
import { draft, localBlueprint } from "../src/defaults";
import { command, ffmpeg, probe } from "../src/ffmpeg";
import { llm, stock, transcription } from "../src/providers";
import { render } from "../src/render";
import { connection, queueName } from "../src/queue";
import { hasReferenceDialogue, optionsSchema, productSchema, projectAssets, referenceUrl, scriptSchema, type Asset } from "../src/schema";
import { materialize, put } from "../src/storage";
import { timeline } from "../src/timeline";

async function fetchBroll(id: string, query: string, dir: string): Promise<Asset | undefined> {
  const candidate = await stock.search(query);
  if (!candidate) return;
  const response = await fetch(candidate.url, { redirect: "error", signal: AbortSignal.timeout(25000) });
  if (!response.ok || !response.body || !response.headers.get("content-type")?.startsWith("video/mp4")) return;
  const path = join(dir, "broll.mp4");
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      if (size > 20 * 1024 * 1024) done(new Error("B-roll vượt 20 MB."));
      else done(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), limit, createWriteStream(path));
  const media = await probe(path);
  if (!media.streams.some(stream => stream.codec_type === "video") || !(Number(media.format.duration) > 0)) return;
  const key = `${id}/${randomUUID()}.mp4`;
  await put(key, path);
  return { key, name: "B-roll Pexels", kind: "video", source: candidate.source, license: candidate.license };
}

const worker = new Worker<{ id: string; run: string }>(queueName, async job => {
  const { id, run } = job.data;
  const where = { id, run };
  const project = await db.project.findFirst({ where, include: { product: true } });
  if (!project || project.status !== job.name) return;
  const dir = await mkdtemp(join(tmpdir(), "review-job-"));
  const progress = async (value: number) => {
    await db.project.updateMany({ where, data: { progress: value, error: null } });
    await job.updateProgress(value);
  };
  try {
    await progress(5);
    const assets = projectAssets(project.product.assets, project.broll);
    const options = optionsSchema.parse(project);
    if (job.name === "render") {
      const output = await render(dir, scriptSchema.parse(project.script), assets, project.seconds, project.language, progress);
      const key = `${id}/${run}.mp4`;
      await put(key, output);
      await db.project.updateMany({ where, data: { output: key, status: "done", progress: 100 } });
      return;
    }
    const reference = join(dir, "reference.mp4");
    if (project.source === "upload") {
      await materialize(project.reference, reference);
    } else {
      try {
        await command("yt-dlp", [
          "--ignore-config", "--js-runtimes", "node", "--no-playlist", "--no-cache-dir", "--no-part", "--no-progress", "--socket-timeout", "15",
          "--max-filesize", "60M", "--match-filter", "duration <= 180",
          "-f", "b[ext=mp4][height<=1080]", "-o", reference, "--", referenceUrl(project.reference),
        ]);
      } catch {
        throw new Error("Không tải được video từ nền tảng. Hãy dùng bản MP4 mà bạn có quyền phân tích.");
      }
      const file = await stat(reference).catch(() => null);
      if (!file || file.size > 60 * 1024 * 1024) throw new Error("Video mẫu qua liên kết bị giới hạn 60 MB và 180 giây.");
    }
    const media = await probe(reference);
    const duration = Number(media.format.duration);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 180) throw new Error("Video mẫu vượt giới hạn 180 giây hoặc không đọc được.");
    const { stderr } = await command("ffmpeg", ["-hide_banner", "-nostdin", "-loglevel", "info", "-i", reference,
      "-vf", "select='eq(n,0)+gt(scene,0.32)',scale=384:-2,showinfo", "-an", "-fps_mode", "vfr", "-f", "null", "-"]);
    const timestamps = [...stderr.matchAll(/pts_time:([\d.]+)/g)].map(match => Number(match[1]));
    const sceneCount = Math.min(250, Math.max(1, timestamps.length));
    await progress(25);
    const product = productSchema.parse(project.product.details);
    let blueprint = localBlueprint(sceneCount, duration);
    let script = draft(product, options, assets.length);
    if (process.env.OPENAI_API_KEY) {
      const picks = timestamps.filter((_, index) => index % Math.max(1, Math.ceil(timestamps.length / 8)) === 0).slice(0, 8);
      await Promise.all(picks.map((at, index) =>
        ffmpeg(["-ss", String(at), "-i", reference, "-frames:v", "1", "-vf", "scale=384:-2", join(dir, `frame-${index}.jpg`)])));
      const audio = join(dir, "reference.wav");
      let transcript = "";
      if (media.streams.some(stream => stream.codec_type === "audio")) {
        await ffmpeg(["-i", reference, "-vn", "-ac", "1", "-ar", "16000", audio]);
        transcript = await transcription.transcribe(audio);
      }
      await progress(55);
      const frames = (await readdir(dir)).filter(name => name.endsWith(".jpg")).map(name => join(dir, name));
      const classified = await llm.analyze(transcript, frames, sceneCount, duration);
      if (!hasReferenceDialogue(transcript, Object.values(classified).flat().join(" "))) blueprint = classified;
      await progress(75);
      try {
        script = await llm.draft(blueprint, product, options, assets.map(asset => asset.kind));
        timeline(script, options.seconds, assets.length);
        const fields = [...script.hooks, script.caption, ...script.scenes.flatMap(scene => [scene.narration, scene.overlay, scene.caption])];
        if (fields.some(field => hasReferenceDialogue(transcript, field))) throw new Error("Kịch bản trùng lời thoại mẫu.");
        if (!(await llm.grounded(product, script))) throw new Error("Kịch bản có thông tin chưa được cung cấp.");
      } catch {
        script = draft(product, options, assets.length);
        script.warnings.push("Bản nháp mẫu được dùng vì kịch bản AI không hợp lệ hoặc provider chưa phản hồi.");
      }
    } else {
      script.warnings.push("Chế độ local dùng nhịp cắt FFmpeg và kịch bản mẫu. Cấu hình OpenAI để bật Whisper và phân tích Vision.");
    }
    const broll = await fetchBroll(id, product.name, dir).catch(() => undefined);
    if (broll && script.warnings.length < 10) script.warnings.push("Có B-roll Pexels để chọn cho cảnh minh họa. Hãy kiểm tra ngữ cảnh và giấy phép trước khi sử dụng.");
    await db.project.updateMany({ where, data: { blueprint, script, broll, status: "review", progress: 100 } });
  } catch (error) {
    const message = error instanceof Error && !("cmd" in error) ? error.message.slice(0, 350) : "Không xử lý được tệp media. Kiểm tra định dạng và thử lại.";
    const final = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
    await db.project.updateMany({ where, data: { error: message, ...(final ? { status: job.name === "render" ? "review" : "failed" } : {}) } });
    throw new Error(message);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, { connection: connection(), concurrency: 1 });

worker.on("failed", (job, error) => {
  console.error(job?.id, error.message);
  if (!job) return;
  void (async () => {
    if (await job.getState() !== "failed") return;
    await db.project.updateMany({
      where: { id: job.data.id, run: job.data.run, status: job.name },
      data: {
        status: job.name === "render" ? "review" : "failed",
        error: "Job đã dừng sau khi thử lại. Hãy chạy lại từ trang dự án.",
      },
    });
  })().catch(error => console.error("Không cập nhật được trạng thái job:", error.message));
});
worker.on("error", error => console.error(error.message));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => { await worker.close(); await db.$disconnect(); });
}
