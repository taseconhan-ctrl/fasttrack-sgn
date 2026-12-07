import type { Blueprint, Options, Product, Script } from "./schema";

export function draft(product: Product, options: Options, count: number): Script {
  const vi = options.language === "vi";
  const hooks: Script["hooks"] = vi
    ? [`${product.name} có gì đáng xem?`, `Đang cân nhắc ${product.name}? Xem thử nhé.`, `Cùng xem nhanh ${product.name}.`]
    : [`Curious about ${product.name}?`, `Considering ${product.name}?`, `Let's look at ${product.name}.`];
  const facts = [product.description, product.pros, product.cons, product.price];
  const close = product.purchase ? (vi ? "Xem thêm qua liên kết mua hàng." : "See the purchase link for details.") : (vi ? "Bạn muốn biết thêm điều gì?" : "What would you like to know?");
  const entries = [hooks[0], ...facts.filter(Boolean), close];
  const countScenes = entries.length;
  const base = Math.floor((options.seconds - 3) / (countScenes - 1));
  const warnings = [["giá", product.price], ["ưu điểm", product.pros], ["nhược điểm", product.cons], ["đối tượng", product.audience]]
    .filter(([, value]) => !value).map(([name]) => `[Cần bổ sung] ${name}`);
  return {
    hooks, selected: 0, warnings,
    scenes: entries.map((narration, index) => ({
      seconds: index === 0 ? 3 : base + (index === countScenes - 1 ? (options.seconds - 3) % (countScenes - 1) : 0),
      narration: narration.length > 300 ? `${narration.slice(0, 290).replace(/\s+\S*$/, "")}…` : narration,
      overlay: index === 0 ? product.name : "",
      visual: vi ? "Ảnh hoặc clip sản phẩm" : "Product photo or clip",
      asset: index % count, caption: "",
    })),
    caption: vi ? `Xem nhanh ${product.name}.` : `A quick look at ${product.name}.`,
    hashtags: ["#review", "#reviewsanpham", "#trainghiem", "#goiy", "#tiktokreview"],
  };
}

export function localBlueprint(scenes: number, duration: number): Blueprint {
  return {
    hook: "câu hỏi", structure: ["Hook", "Giới thiệu", "Demo", "Ưu/nhược", "CTA"],
    sceneCount: scenes, pacing: `Ước lượng ${(duration / scenes).toFixed(1)} giây/cảnh từ FFmpeg`,
    typography: "Chưa xác định", tone: "Chưa xác định", cta: "Chưa xác định", music: "Chưa xác định",
  };
}
