import Link from "next/link";
import { db } from "@/src/db";
import { assetsSchema, productSchema } from "@/src/schema";
import { Button } from "../ui/button";
export const dynamic = "force-dynamic";
export default async function Products() {
  const items = await db.product.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return <>
    <div className="hero"><h1>Thư viện sản phẩm</h1></div>
    <div className="stack">{items.map(item => {
      const product = productSchema.parse(item.details);
      const assets = assetsSchema.parse(item.assets);
      return <article className="card" key={item.id}><div className="row"><h2>{product.name}</h2><Button asChild variant="outline"><Link href={`/?product=${item.id}`}>Dùng cho dự án mới</Link></Button></div><p>{product.description}</p><p className="muted">{assets.length} tài nguyên{product.price && ` · ${product.price}`}</p></article>;
    })}{!items.length && <p className="muted">Sản phẩm sẽ được lưu khi bạn tạo dự án.</p>}</div>
  </>;
}
