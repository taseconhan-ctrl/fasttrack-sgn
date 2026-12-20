import type { Script } from "./schema";

export const frame = { width: 1080, height: 1920, fps: 30 };
export const safe = { left: 96, right: 216, top: 200, bottom: 470 };
export const captionPoint = { x: 432, y: 1370 };

export function timeline(script: Script, duration: number, assetCount: number) {
  if (script.scenes.reduce((total, scene) => total + scene.seconds, 0) !== duration) {
    throw new Error(`Tổng thời lượng các cảnh phải là ${duration} giây.`);
  }
  let start = 0;
  return script.scenes.map((scene, index) => {
    if (scene.asset >= assetCount) throw new Error("Tài nguyên được chọn không tồn tại.");
    const entry = { ...scene, narration: index === 0 ? script.hooks[script.selected] : scene.narration, start, end: start + scene.seconds };
    start = entry.end;
    return entry;
  });
}
