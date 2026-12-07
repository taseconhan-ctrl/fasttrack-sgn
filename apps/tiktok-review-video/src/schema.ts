import { z } from "zod";

const line = (max: number) => z.string().trim().min(1).max(max);
export const idSchema = z.string().uuid();
export const productSchema = z.object({
  name: line(100), description: line(800), price: z.string().trim().max(100),
  pros: z.string().trim().max(500), cons: z.string().trim().max(500),
  audience: z.string().trim().max(200),
  purchase: z.union([z.url({ protocol: /^https?$/ }).max(500), z.literal("")]),
});
export const optionsSchema = z.object({
  seconds: z.coerce.number().pipe(z.union([z.literal(15),z.literal(30),z.literal(45),z.literal(60)])),
  tone: z.enum(["Hài hước", "Chân thật", "Chuyên gia", "Chốt đơn"]),
  language: z.enum(["vi", "en"]),
});
export const assetSchema = z.object({
  key: line(200), name: line(200), kind: z.enum(["image", "video"]),
  source: z.url().optional(), license: z.url().optional(),
});
export const assetsSchema = z.array(assetSchema).min(3).max(5);
export function projectAssets(assets: unknown, broll: unknown) {
  const originals = assetsSchema.parse(assets);
  return broll ? [...originals, assetSchema.parse(broll)] : originals;
}
export const blueprintSchema = z.object({
  hook: z.enum(["câu hỏi", "gây sốc", "vấn đề-giải pháp", "đừng mua nếu"]),
  structure: z.array(line(60)).min(1).max(10), sceneCount: z.number().int().min(1).max(250),
  pacing: line(150), typography: line(150), tone: line(150), cta: line(150), music: line(150),
});
export const sceneSchema = z.object({
  seconds: z.number().int().min(2).max(60), narration: line(300),
  visual: line(200), asset: z.number().int().min(0).max(5), overlay: z.string().trim().max(100),
  caption: z.string().trim().max(150),
});
export const scriptSchema = z.object({
  hooks: z.tuple([line(140), line(140), line(140)]), selected: z.number().int().min(0).max(2),
  scenes: z.array(sceneSchema).min(2).max(12),
  warnings: z.array(line(200)).max(10), caption: line(280),
  hashtags: z.array(z.string().regex(/^#[\p{L}\p{N}_]+$/u).max(32)).min(5).max(8),
});
export type Product = z.infer<typeof productSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Blueprint = z.infer<typeof blueprintSchema>;
export type Script = z.infer<typeof scriptSchema>;
export type Options = z.infer<typeof optionsSchema>;

export function referenceUrl(raw: string) {
  const url = new URL(raw);
  const short = /^[\w-]{11}$/.test(url.pathname.split("/")[2] ?? "");
  const youtube = ["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname)
    && url.pathname.startsWith("/shorts/") && short;
  const tiktok = ["www.tiktok.com", "tiktok.com", "m.tiktok.com"].includes(url.hostname)
    && /^\/@[\w.-]+\/video\/\d+\/?$/.test(url.pathname);
  const share = ["vm.tiktok.com", "vt.tiktok.com"].includes(url.hostname) && /^\/[\w-]+\/?$/.test(url.pathname);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !(youtube || tiktok || share)) {
    throw new Error("Dùng liên kết TikTok hoặc YouTube Shorts công khai.");
  }
  return `https://${url.hostname}${url.pathname}`;
}

// Guard against verbatim reuse even when the model ignores the abstraction prompt.
export function hasReferenceDialogue(transcript: string, candidate: string) {
  const words = (text: string) => text.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const windows = (text: string) => {
    const tokens = words(text);
    return tokens.slice(7).map((_, index) => tokens.slice(index, index + 8).join(" "));
  };
  const original = new Set(windows(transcript));
  return windows(candidate).some(phrase => original.has(phrase));
}
