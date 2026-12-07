import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/src/db";
import { enqueue } from "@/src/queue";
import { idSchema, projectAssets, scriptSchema } from "@/src/schema";
import { timeline } from "@/src/timeline";

type Context = { params: Promise<{ id: string }> };
const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("retry") }),
  z.object({ action: z.enum(["save", "render"]), script: scriptSchema }),
]);

function find(id: string) {
  return db.project.findUnique({
    where: { id }, include: { product: true },
    omit: { reference: true, run: true },
  });
}

export async function GET(_request: Request, context: Context) {
  const id = idSchema.safeParse((await context.params).id);
  const project = id.success ? await find(id.data) : null;
  return project ? Response.json(project) : Response.json({ error: "Không tìm thấy dự án." }, { status: 404 });
}

export async function PATCH(request: Request, context: Context) {
  try {
    const id = idSchema.parse((await context.params).id);
    const input = requestSchema.parse(await request.json());
    const project = await find(id);
    if (!project) return Response.json({ error: "Không tìm thấy dự án." }, { status: 404 });
    const retry = input.action === "retry";
    if (retry ? project.status !== "failed" : !["review", "done"].includes(project.status)) {
      return Response.json({ error: "Dự án đang xử lý hoặc chưa sẵn sàng." }, { status: 409 });
    }
    const script = retry ? undefined : input.script;
    if (script) timeline(script, project.seconds, projectAssets(project.product.assets, project.broll).length);
    const name = retry ? "analysis" : "render";
    const run = randomUUID();
    const saving = input.action === "save";
    const result = await db.project.updateMany({
      where: { id, status: project.status },
      data: saving ? { script, output: null, status: "review", error: null } : { script, status: name, run, progress: 0, error: null, ...(retry ? {} : { output: null }) },
    });
    if (!result.count) return Response.json({ error: "Dự án đã thay đổi. Hãy tải lại." }, { status: 409 });
    if (!saving) {
      try {
        await enqueue(name, id, run);
      } catch {
        await db.project.updateMany({ where: { id, run, status: name, progress: 0 }, data: { status: retry ? "failed" : "review", error: "Hàng đợi chưa sẵn sàng." } });
        return Response.json({ error: "Hàng đợi chưa sẵn sàng." }, { status: 503 });
      }
    }
    return Response.json(await find(id));
  } catch (error) {
    return Response.json({ error: error instanceof Error && !("clientVersion" in error) ? error.message.slice(0, 350) : "Không thể cập nhật dự án." }, { status: 400 });
  }
}
