import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ffmpeg, probe } from "./ffmpeg";
import { voice } from "./providers";
import type { Asset, Script } from "./schema";
import { materialize } from "./storage";
import { captionPoint, frame, safe, timeline } from "./timeline";

function time(seconds: number) {
  const cs = Math.round(seconds * 100);
  return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, "0")}:${String(Math.floor(cs / 100) % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
}
function safeAss(text: string) {
  return text.replace(/[{}\\]/g, "").replace(/\s+/g, " ").trim();
}
function chunks(text: string, length: number) {
  const result: string[] = [];
  let current = "";
  for (const word of safeAss(text).split(" ").flatMap(word => word.match(new RegExp(`.{1,${length}}`, "gu")) ?? [])) {
    if (current && current.length + word.length + 1 > length) {
      result.push(current);
      current = "";
    }
    current = current ? `${current} ${word}` : word;
  }
  if (current) result.push(current);
  return result;
}
export function subtitles(narration: string, overlay: string, duration: number, speech: number) {
  const lines = chunks(narration, 12);
  const words = lines.reduce((total, line) => total + line.split(" ").length, 0);
  let elapsed = 0;
  const events = lines.map(line => {
    const start = elapsed;
    elapsed += line.split(" ").length / words * speech;
    return `Dialogue: 0,${time(start)},${time(Math.min(elapsed, duration))},Caption,,0,0,0,,{\\pos(${captionPoint.x},${captionPoint.y})}${line}`;
  });
  const title = chunks(overlay, 15).join("\\N");
  if (title) events.unshift(`Dialogue: 0,${time(0)},${time(Math.min(3, duration))},Title,,0,0,0,,{\\pos(${captionPoint.x},320)}${title}`);
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${frame.width}
PlayResY: ${frame.height}
WrapStyle: 0
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,DejaVu Sans,51,&H000BE8FF,&H00FFFFFF,&H00141118,&H00141118,-1,0,0,0,100,100,0,0,3,9,0,5,${safe.left},${safe.right},${safe.bottom},1
Style: Title,DejaVu Sans,42,&H00FFFFFF,&H00FFFFFF,&H00141118,&H00141118,-1,0,0,0,100,100,0,0,3,8,0,8,${safe.left},${safe.right},${safe.top},1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${events.join("\n")}
`;
}

export async function render(dir: string, script: Script, assets: Asset[], seconds: number, language: string, progress: (value: number) => Promise<void>) {
  const scenes = timeline(script, seconds, assets.length);
  const inputs = await Promise.all(assets.map(async (asset, index) => {
    const path = join(dir, `asset-${index}.${asset.key.split(".").at(-1)}`);
    await materialize(asset.key, path);
    return path;
  }));
  const clips: string[] = [];
  for (const [index, scene] of scenes.entries()) {
    const audio = join(dir, `voice-${index}.wav`);
    await voice.speak(scene.narration, language, audio);
    const raw = Number((await probe(audio)).format.duration);
    if (!Number.isFinite(raw) || raw <= 0) throw new Error("Không đọc được giọng TTS.");
    const tempo = Math.max(1, raw / (scene.seconds - 0.12));
    if (tempo > 2) throw new Error(`Lời thoại cảnh ${index + 1} quá dài. Hãy rút gọn hoặc tăng thời lượng cảnh.`);
    const ass = join(dir, `scene-${index}.ass`);
    await writeFile(ass, subtitles(scene.narration, scene.overlay || scene.caption, scene.seconds, raw / tempo));
    const clip = join(dir, `clip-${index}.mp4`);
    const still = assets[scene.asset].kind === "image";
    const crop = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1";
    const motion = still
      ? `${crop},zoompan=z='min(zoom+0.001,1.15)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=${scene.seconds * frame.fps}:s=1080x1920:fps=30`
      : `${crop},fps=30`;
    await ffmpeg([
      ...(still ? [] : ["-stream_loop", "-1"]), "-i", inputs[scene.asset], "-i", audio,
      "-map", "0:v:0", "-map", "1:a:0", "-vf", `${motion},ass=${ass},format=yuv420p`,
      "-af", `atempo=${tempo.toFixed(5)},apad`, "-t", String(scene.seconds), "-frames:v", String(scene.seconds * frame.fps),
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "21", "-threads", "2",
      "-c:a", "aac", "-ar", "48000", "-ac", "2", clip,
    ]);
    clips.push(`file '${clip}'`);
    await progress(25 + Math.round(60 * clips.length / scenes.length));
  }
  const list = join(dir, "clips.txt");
  await writeFile(list, clips.join("\n"));
  const output = join(dir, "review.mp4");
  const track = process.env.ROYALTY_FREE_MUSIC_PATH;
  const music = track ? ["-stream_loop", "-1", "-i", track] : [
    "-f", "lavfi", "-i",
    "aevalsrc=0.045*(sin(2*PI*130.81*t)+0.42*sin(2*PI*196*t)+0.24*sin(2*PI*261.63*t))*(0.55+0.45*cos(2*PI*0.75*t)):s=48000",
  ];
  await ffmpeg([
    "-f", "concat", "-safe", "0", "-i", list, ...music,
    "-filter_complex", "[0:a]asplit[voice][side];[1:a]volume=0.38,apad[bg];[bg][side]sidechaincompress=threshold=0.025:ratio=10:attack=20:release=350[duck];[voice][duck]amix=inputs=2:duration=first:normalize=0[a]",
    "-map", "0:v:0", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
    "-t", String(seconds), "-movflags", "+faststart", output,
  ]);
  return output;
}
