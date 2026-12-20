import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { probe } from "./ffmpeg";
import { put } from "./storage";

export const MB = 1024 * 1024;
export const maxBody = 132 * MB;
export async function upload(file: File, owner: string, dir: string, reference: boolean) {
  const extensions: Record<string,string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4" };
  const ext = extensions[file.type];
  const limit = reference ? 60 : ext === "mp4" ? 12 : 8;
  if (!ext || (reference && ext !== "mp4") || file.size === 0 || file.size > limit * MB) {
    throw new Error(`Tệp ${file.name} phải đúng định dạng và dưới ${limit} MB.`);
  }
  const filename = `${randomUUID()}.${ext}`;
  const path = join(dir, filename);
  await pipeline(Readable.fromWeb(file.stream() as Parameters<typeof Readable.fromWeb>[0]), createWriteStream(path));
  const { streams, format } = await probe(path);
  const video = streams.find(stream => stream.codec_type === "video");
  const kind = ext === "mp4" ? "video" : "image";
  const valid = kind === "video" ? format.format_name.split(",").includes("mp4") && Number(format.duration) > 0 && Number(format.duration) <= (reference ? 180 : 60)
    : video?.codec_name === ({ jpg: "mjpeg", png: "png", webp: "webp" })[ext];
  if (!valid || !video?.width || !video.height || video.width * video.height > 16_800_000) {
    throw new Error("Định dạng, kích thước khung hình hoặc thời lượng tệp không hợp lệ.");
  }
  const key = `${owner}/${filename}`;
  await put(key, path);
  return { key, name: file.name.slice(0, 200), kind } as const;
}
