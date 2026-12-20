import Link from "next/link";
import { db } from "@/src/db";
import { productSchema } from "@/src/schema";
import { Button } from "../ui/button";
export const dynamic = "force-dynamic";
export default async function Projects() {
  const items = await db.project.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { product: true } });
  const status: Record<string,string> = { analysis: "Đang phân tích", review: "Chờ duyệt", render: "Đang render", done: "Hoàn tất", failed: "Cần thử lại" };
  return <>
    <div className="hero"><h1>Lịch sử dự án</h1></div>
    <div className="stack">{items.map(item => <article className="card row" key={item.id}><div><h2><Link href={`/projects/${item.id}`}>{productSchema.parse(item.product.details).name}</Link></h2><p className="muted">{item.seconds} giây · {status[item.status]}</p></div><Button asChild variant="outline"><Link href={`/projects/${item.id}`}>Mở dự án</Link></Button></article>)}
    {!items.length && <p className="muted">Chưa có dự án. <Link href="/">Tạo dự án mới</Link></p>}</div>
  </>;
}
