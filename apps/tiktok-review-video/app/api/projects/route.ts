import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db } from "@/src/db";
import { enqueue } from "@/src/queue";
import { idSchema, optionsSchema, productSchema, referenceUrl } from "@/src/schema";
import { maxBody, upload } from "@/src/upload";

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (!length || length > maxBody) return Response.json({ error: "Biểu mẫu vượt giới hạn 132 MB hoặc thiếu kích thước." }, { status: 413 });
  const dir = await mkdtemp(join(tmpdir(), "review-upload-"));
  try {
    const form = await request.formData();
    const options = optionsSchema.parse(Object.fromEntries(form));
    const savedId = form.get("productId");
    const id = randomUUID();
    const mode = form.get("source");
    const file = form.get("referenceFile");
    const reference = mode === "upload" && file instanceof File
      ? (await upload(file, id, dir, true)).key
      : referenceUrl(String(form.get("referenceUrl") ?? ""));
    const source = mode === "upload" && file instanceof File ? "upload" : "link";
    let productId: string;
    if (savedId) {
      const existing = await db.product.findUnique({ where: { id: idSchema.parse(savedId) } });
      if (!existing) throw new Error("Sản phẩm đã lưu không tồn tại.");
      productId = existing.id;
    } else {
      const details = productSchema.parse(Object.fromEntries(form));
      const files = form.getAll("assets");
      if (files.length < 3 || files.length > 5 || !files.every(file => file instanceof File)) {
        throw new Error("Cần tải lên 3–5 ảnh hoặc clip sản phẩm.");
      }
      productId = randomUUID();
      const assets = [];
      for (const file of files as File[]) assets.push(await upload(file, productId, dir, false));
      await db.product.create({ data: { id: productId, details, assets } });
    }
    const run = randomUUID();
    await db.project.create({ data: { id, productId, reference, source, ...options, run } });
    try {
      await enqueue("analysis", id, run);
    } catch {
      await db.project.updateMany({ where: { id, run, status: "analysis", progress: 0 }, data: { status: "failed", error: "Hàng đợi chưa sẵn sàng. Hãy thử phân tích lại." } });
    }
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error && !("cmd" in error) && !("clientVersion" in error) ? error.message.slice(0, 350) : "Không lưu được dự án hoặc không đọc được tệp.";
    return Response.json({ error: message }, { status: 400 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
