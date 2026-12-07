"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "./button";

export function CreateProject({ products, selected }: { products: { id: string; name: string }[]; selected?: string }) {
  const router = useRouter();
  const [source, setSource] = useState("upload");
  const [product, setProduct] = useState(products.find(item => item.id === selected)?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/projects", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.push(`/projects/${result.id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Không tạo được dự án.");
    } finally { setBusy(false); }
  }
  return <form className="grid" onSubmit={submit}>
    <div className="stack">
      <section className="card">
        <h2>Video mẫu</h2>
        <label>Nguồn video<select name="source" value={source} onChange={event => setSource(event.target.value)}><option value="upload">Tải MP4 lên</option><option value="link">TikTok hoặc YouTube Shorts</option></select></label>
        {source === "upload" ? <label>Video MP4<input type="file" accept="video/mp4,.mp4" name="referenceFile" required /><small>Tối đa 60 MB · 180 giây</small></label>
          : <label>Liên kết video công khai<input type="url" name="referenceUrl" placeholder="https://" required /></label>}
        <p className="muted">Chỉ phân tích cấu trúc và ý tưởng. Video gốc, lời thoại và nhạc mẫu không đi vào bản xuất.</p>
      </section>
      <section className="card">
        <h2>Sản phẩm</h2>
        {products.length > 0 && <label>Thư viện sản phẩm<select name="productId" value={product} onChange={event => setProduct(event.target.value)}><option value="">Thêm sản phẩm mới</option>{products.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        {!product && <>
          <div className="fields">
            <label>Tên sản phẩm<input name="name" required maxLength={100} /></label>
            <label>Giá<input name="price" placeholder="Ví dụ 299.000 ₫" maxLength={100} /></label>
          </div>
          <label>Mô tả<textarea name="description" required maxLength={800} /></label>
          <div className="fields">
            <label>Ưu điểm<textarea name="pros" maxLength={500} /></label>
            <label>Nhược điểm<textarea name="cons" maxLength={500} /></label>
            <label>Đối tượng khách hàng<input name="audience" maxLength={200} /></label>
            <label>Link mua (tùy chọn)<input type="url" name="purchase" maxLength={500} /></label>
          </div>
          <label>Ảnh và clip sản phẩm<input type="file" name="assets" multiple required accept="image/jpeg,image/png,image/webp,video/mp4,.mp4" /><small>Chọn 3–5 tệp. Ảnh tối đa 8 MB, MP4 tối đa 12 MB và 60 giây.</small></label>
        </>}
      </section>
    </div>
    <section className="card">
      <h2>Tùy chọn video</h2>
      <label>Tông giọng<select name="tone" defaultValue="Chân thật">{["Hài hước","Chân thật","Chuyên gia","Chốt đơn"].map(tone => <option key={tone}>{tone}</option>)}</select></label>
      <div className="fields">
        <label>Thời lượng<select name="seconds" defaultValue="30">{[15,30,45,60].map(seconds => <option value={seconds} key={seconds}>{seconds} giây</option>)}</select></label>
        <label>Ngôn ngữ<select name="language"><option value="vi">Tiếng Việt</option><option value="en">Tiếng Anh</option></select></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <Button disabled={busy}>{busy ? "Đang tải tệp…" : "Tạo dự án và phân tích"}</Button>
    </section>
  </form>;
}
