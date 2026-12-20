import { db } from "@/src/db";
import { idSchema } from "@/src/schema";
import { contentType, open } from "@/src/storage";
export async function GET(request: Request, { params }: { params: Promise<{ owner: string; file: string }> }) {
  const { owner, file } = await params;
  const key = `${owner}/${file}`;
  try {
    if (!idSchema.safeParse(owner).success) return new Response(null, { status: 404 });
    const project = await db.project.findUnique({ where: { id: owner }, select: { reference: true } });
    if (project?.reference === key) return new Response(null, { status: 404 });
    const result = await open(key, request.headers.get("range") ?? undefined);
    const headers = new Headers({ "Content-Type": contentType(key), "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff" });
    if (result.length !== undefined) headers.set("Content-Length", String(result.length));
    if (result.range) headers.set("Content-Range", result.range);
    if (new URL(request.url).searchParams.has("download")) headers.set("Content-Disposition", 'attachment; filename="tiktok-review.mp4"');
    return new Response(result.stream, { status: result.range ? 206 : 200, headers });
  } catch (error) {
    if (error instanceof RangeError) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${error.message}` } });
    return new Response(null, { status: 404 });
  }
}
