import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execute = promisify(execFile);
export function command(binary: string, args: string[], timeout = 120_000) {
  return execute(binary, args, { timeout, maxBuffer: 4 * 1024 * 1024 });
}
export async function probe(path: string) {
  const { stdout } = await command("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", path], 15000);
  return JSON.parse(stdout) as {
    format: { duration?: string; format_name: string };
    streams: { codec_type: string; width?: number; height?: number; codec_name?: string }[];
  };
}
export async function ffmpeg(args: string[]) {
  return command("ffmpeg", ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-filter_threads", "2", "-filter_complex_threads", "2", ...args], 300_000);
}
