import type { Metadata } from "next";
import Link from "next/link";
import { Theme } from "./ui/theme";
import "./style.css";

export const metadata: Metadata = { title: "TikTok Review Video Auto-Maker", description: "Studio tạo video review từ tài nguyên sản phẩm." };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi" suppressHydrationWarning><body>
    <script dangerouslySetInnerHTML={{ __html: 'try { const t=localStorage.getItem("review-theme"); if(t==="light"||t==="dark")document.documentElement.dataset.theme=t; } catch {}' }} />
    <header className="bar"><div className="shell bar-inner">
      <Link href="/" className="brand"><span aria-hidden="true">▶</span> Review Studio</Link>
      <nav aria-label="Điều hướng"><Link href="/">Tạo dự án</Link><Link href="/projects">Lịch sử</Link><Link href="/products">Sản phẩm</Link><Theme /></nav>
    </div></header>
    <main className="shell main">{children}</main>
  </body></html>;
}
