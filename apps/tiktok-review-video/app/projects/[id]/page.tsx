import { notFound } from "next/navigation";
import { db } from "@/src/db";
import { idSchema, productSchema } from "@/src/schema";
import { Studio } from "./studio";
export const dynamic = "force-dynamic";
export default async function Project({ params }: { params: Promise<{ id: string }> }) {
  const id = idSchema.safeParse((await params).id);
  const item = id.success ? await db.project.findUnique({ where: { id: id.data }, include: { product: true } }) : null;
  if (!item) notFound();
  return <><div className="hero"><h1>{productSchema.parse(item.product.details).name}</h1><p className="muted">Video review · {item.seconds} giây · 1080 × 1920</p></div><Studio id={item.id} /></>;
}
