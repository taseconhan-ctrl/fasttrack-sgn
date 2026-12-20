import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const root = resolve(process.env.STORAGE_DIR ?? "data");
const bucket = process.env.S3_BUCKET;
const s3 = bucket ? new S3Client({
  region: process.env.AWS_REGION ?? "us-east-1",
  endpoint: process.env.S3_ENDPOINT || undefined,
  forcePathStyle: Boolean(process.env.S3_ENDPOINT),
}) : null;

export function contentType(key: string) {
  return key.endsWith(".mp4") ? "video/mp4" : key.endsWith(".png") ? "image/png" : key.endsWith(".webp") ? "image/webp" : "image/jpeg";
}
function pathFor(key: string) {
  if (!/^[0-9a-f-]+\/[0-9a-f-]+\.(mp4|jpg|png|webp)$/.test(key)) throw new Error("Tệp không hợp lệ.");
  return resolve(root, key);
}
export async function put(key: string, file: string) {
  const path = pathFor(key);
  if (s3) {
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: createReadStream(file), ContentLength: (await stat(file)).size, ContentType: contentType(key) }));
    return;
  }
  await mkdir(dirname(path), { recursive: true });
  await pipeline(createReadStream(file), createWriteStream(path));
}
export async function open(key: string, range?: string) {
  const path = pathFor(key);
  if (s3) {
    const result = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: range }));
    if (!result.Body) throw new Error("Tệp không tồn tại.");
    return { stream: result.Body.transformToWebStream(), length: result.ContentLength, range: result.ContentRange };
  }
  const size = (await stat(path)).size;
  let start = 0;
  let end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) throw new RangeError(String(size));
    if (!match[1]) start = Math.max(0, size - Number(match[2]));
    else {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    }
    if (start > end) throw new RangeError(String(size));
  }
  return { stream: Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream<Uint8Array>, length: end - start + 1, range: range ? `bytes ${start}-${end}/${size}` : undefined };
}
export async function materialize(key: string, target: string) {
  const { stream } = await open(key);
  await pipeline(Readable.fromWeb(stream as Parameters<typeof Readable.fromWeb>[0]), createWriteStream(target));
}
