import { db } from "@/src/db";
import { productSchema } from "@/src/schema";
import { CreateProject } from "./ui/create-project";

export const dynamic = "force-dynamic";
export default async function Home({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const products = await db.product.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const selected = (await searchParams).product;
  return <>
    <div className="hero"><h1>TikTok Review Video<br />Auto-Maker</h1><p className="muted">Phân tích nhịp và cấu trúc của video mẫu, rồi dựng video review gốc từ tài nguyên sản phẩm của bạn.</p></div>
    <CreateProject selected={selected} products={products.map(({ id, details }) => ({ id, name: productSchema.parse(details).name }))} />
  </>;
}
