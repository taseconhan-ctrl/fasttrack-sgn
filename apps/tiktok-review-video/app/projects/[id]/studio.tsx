"use client";
import { useEffect, useState } from "react";
import type { Asset, Blueprint, Product, Script } from "@/src/schema";
import { Button } from "../../ui/button";

type Data = { status: string; progress: number; seconds: number; error: string | null; output: string | null; blueprint: Blueprint | null; script: Script | null; broll: Asset | null; product: { assets: Asset[]; details: Product } };
const phases = ["Phân tích", "Kịch bản", "Duyệt", "Render", "Hoàn tất"];
const active: Record<string,number> = { analysis: 0, failed: 0, review: 2, render: 3, done: 4 };
const notes = "Nếu video có tài trợ hoặc link affiliate, hãy bật nhãn nội dung quảng cáo trên TikTok.";
const posting = "Thử 19:00–21:00 theo giờ địa phương, rồi đối chiếu với TikTok Analytics.";
const labels: Record<keyof Blueprint,string> = {
  hook:"Loại hook", structure:"Cấu trúc", sceneCount:"Số cảnh ước lượng", pacing:"Nhịp cắt",
  typography:"Kiểu chữ", tone:"Giọng điệu", cta:"CTA", music:"Nhạc nền",
};

export function Studio({ id }: { id: string }) {
  const [data, setData] = useState<Data>();
  const [draft, setDraft] = useState<Script>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(0);
  const status = data?.status;
  useEffect(() => {
    if (status && status !== "analysis" && status !== "render") return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const response = await fetch(`/api/projects/${id}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Không đọc được tiến độ dự án.");
        const next: Data = await response.json();
        if (stopped) return;
        setError("");
        setData(next);
        if (next.script) setDraft(next.script);
        if (["analysis", "render"].includes(next.status)) timer = setTimeout(poll, 1500);
      } catch (error) {
        if (stopped) return;
        setError(error instanceof Error ? error.message : "Mất kết nối.");
        timer = setTimeout(poll, 3000);
      }
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [id, status]);

  async function action(action: "save" | "render" | "retry") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, script: draft }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData(result);
      if (action === "save") setNotice("Đã lưu kịch bản.");
      if (action === "render") setEditing(false);
    } catch (error) { setError(error instanceof Error ? error.message : "Không cập nhật được dự án."); }
    finally { setBusy(false); }
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setNotice("Đã sao chép caption và hashtag."); }
    catch { setError("Trình duyệt không cho phép sao chép tự động."); }
  }
  function change(index: number, patch: Partial<Script["scenes"][number]>) {
    setEditing(true);
    setDraft(previous => previous && ({ ...previous, scenes: previous.scenes.map((scene, position) => position === index ? { ...scene, ...patch } : scene) }));
  }

  if (!data) return <p role="status">{error || "Đang tải dự án…"}</p>;
  const waiting = ["analysis","render"].includes(data.status);
  const canEdit = ["done","review"].includes(data.status);
  const assets = data.broll ? [...data.product.assets, data.broll] : data.product.assets;
  const scene = draft?.scenes[preview];
  const asset = scene && assets[scene.asset];
  const purchase = data.product.details.purchase;
  return <>
    <ol className="steps">{phases.map((phase, index) => <li key={phase} aria-current={(editing && canEdit ? 1 : active[data.status]) === index ? "step" : undefined}>{phase}</li>)}</ol>
    <div className="stack">
      {(error || data.error) && <p className="error" role="alert">{error || data.error}</p>}
      {notice && <p role="status">{notice}</p>}
      {waiting && <section className="card" aria-live="polite"><h2>{data.status === "analysis" ? "Đang phân tích" : "Đang render"} · {data.progress}%</h2><progress aria-label="Tiến độ" value={data.progress} max={100} /></section>}
      {data.status === "failed" && <div><Button onClick={() => action("retry")} disabled={busy}>Phân tích lại</Button></div>}
      {draft && <div className="grid">
        <div className="stack">
          {data.status === "done" && data.output && <section className="card"><h2>Video hoàn tất</h2><video className="preview" controls playsInline src={`/api/media/${data.output}`} /><Button asChild><a href={`/api/media/${data.output}?download`}>Tải MP4</a></Button></section>}
          {canEdit && <>
            <section className="card"><h2>Kịch bản review</h2>
              {draft.warnings.map((warning, index) => <p className="muted" key={index}>{warning}</p>)}
              {draft.hooks.map((hook, index) => <div className="choice" key={index}>
                <input aria-label={`Chọn hook ${index + 1}`} type="radio" name="hook" checked={draft.selected === index} onChange={() => { setDraft({ ...draft, selected: index }); setEditing(true); }} />
                <input type="text" aria-label={`Lời hook ${index + 1}`} maxLength={140} value={hook} onChange={event => {
                  const hooks = [...draft.hooks] as Script["hooks"];
                  hooks[index] = event.target.value;
                  setDraft({ ...draft, hooks }); setEditing(true);
                }} />
              </div>)}
            </section>
            {draft.scenes.map((scene, index) => <section className="card" key={index}>
              <div className="row"><h3>Cảnh {index + 1}</h3><Button variant="outline" onClick={() => setPreview(index)}>Xem cảnh</Button></div>
              <div className="fields">
                <label>Thời lượng (giây)<input type="number" min={2} max={60} value={scene.seconds} onChange={event => change(index, { seconds: Number(event.target.value) })} /></label>
                <label>Ảnh hoặc clip<select value={scene.asset} onChange={event => change(index, { asset: Number(event.target.value) })}>{assets.map((asset, position) => <option value={position} key={asset.key}>{asset.name}</option>)}</select></label>
              </div>
              {index === 0 ? <p className="muted">Lời đọc cảnh đầu dùng hook đang chọn.</p> : <label>Lời đọc<textarea value={scene.narration} maxLength={300} onChange={event => change(index, { narration: event.target.value })} /></label>}
              <label>Mô tả hình<input value={scene.visual} maxLength={200} onChange={event => change(index, { visual: event.target.value })} /></label>
              <label>Chữ trên màn hình<input value={scene.overlay} maxLength={100} onChange={event => change(index, { overlay: event.target.value })} /></label>
              <label>Caption cảnh<input value={scene.caption} maxLength={150} onChange={event => change(index, { caption: event.target.value })} /></label>
            </section>)}
            <div className="actions"><p className="muted">{draft.scenes.reduce((sum, scene) => sum + scene.seconds, 0)} / {data.seconds} giây</p><Button variant="outline" disabled={busy} onClick={() => action("save")}>Lưu kịch bản</Button><Button disabled={busy} onClick={() => action("render")}>Duyệt và render</Button></div>
          </>}
        </div>
        <aside className="stack">
          {canEdit && asset && <section className="card"><h2>Xem trước cảnh {preview + 1}</h2>{asset.kind === "image"
            // eslint-disable-next-line @next/next/no-img-element
            ? <img className="preview" src={`/api/media/${asset.key}`} alt={asset.name} />
            : <video className="preview" controls muted playsInline src={`/api/media/${asset.key}`} />}<p>{preview === 0 ? draft.hooks[draft.selected] : scene.narration}</p>{(scene.overlay || scene.caption) && <p className="muted">{scene.overlay || scene.caption}</p>}{asset.source && <p><a href={asset.source}>Nguồn Pexels</a>{asset.license && <> · <a href={asset.license}>Giấy phép</a></>}</p>}</section>}
          {data.blueprint && <section className="card"><h2>Review Blueprint</h2><dl>{Object.entries(data.blueprint).map(([key, value]) => <div key={key}><dt>{labels[key as keyof Blueprint]}</dt><dd>{Array.isArray(value) ? value.join(" → ") : value}</dd></div>)}</dl></section>}
          <section className="card"><h2>Gói đăng bài</h2>
            {canEdit ? <label>Caption bài đăng<textarea value={draft.caption} maxLength={280} onChange={event => { setDraft({ ...draft, caption: event.target.value }); setEditing(true); }} /></label> : <p>{draft.caption}</p>}
            <p>{draft.hashtags.join(" ")}</p>{purchase && <a href={purchase} target="_blank" rel="noreferrer">Link mua sản phẩm</a>}<p className="muted">{posting}</p><p className="muted">{notes}</p>
            <Button variant="outline" onClick={() => copy([draft.caption, draft.hashtags.join(" "), purchase].filter(Boolean).join("\n\n"))}>Sao chép caption và hashtag</Button>
          </section>
        </aside>
      </div>}
    </div>
  </>;
}
