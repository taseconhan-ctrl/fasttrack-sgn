import assert from "node:assert/strict";
import { test } from "node:test";
import { draft, localBlueprint } from "../src/defaults";
import { subtitles } from "../src/render";
import { blueprintSchema, hasReferenceDialogue, optionsSchema, referenceUrl, scriptSchema } from "../src/schema";
import { captionPoint, frame, safe, timeline } from "../src/timeline";

const product = { name: "Bình Mây", description: "Bình có nắp vặn.", price: "199.000 đồng", pros: "", cons: "", audience: "", purchase: "" };
const options = optionsSchema.parse({ seconds: 30, language: "vi", tone: "Chân thật" });

test("Blueprint parses valid structural metadata and rejects malformed hook and scene count", () => {
  const blueprint = localBlueprint(3, 15);
  assert.deepEqual(blueprintSchema.parse(JSON.parse(JSON.stringify(blueprint))), blueprint);
  assert.equal(blueprintSchema.safeParse({ ...blueprint, hook: "copy dialogue" }).success, false);
  assert.equal(blueprintSchema.safeParse({ ...blueprint, sceneCount: 0 }).success, false);
});

test("Timeline fits supported durations and uses the approved hook", () => {
  for (const seconds of [15, 30, 45, 60]) {
    const config = optionsSchema.parse({ ...options, seconds });
    const script = scriptSchema.parse(draft(product, config, 3));
    script.selected = 2;
    const scenes = timeline(script, seconds, 3);
    assert.equal(scenes[0].narration, script.hooks[2]);
    assert.equal(scenes[0].start, 0);
    assert.equal(scenes.at(-1)?.end, seconds);
    for (let index = 1; index < scenes.length; index++) assert.equal(scenes[index].start, scenes[index - 1].end);
    assert.throws(() => timeline(script, seconds + 1, 3), /Tổng thời lượng/);
    assert.throws(() => timeline(script, seconds, 1), /không tồn tại/);
  }
});

test("Subtitles switch phrases within speech time and reserve TikTok safe area", () => {
  const ass = subtitles("Một chiếc bình màu tím {\\pos(1080,1920)} để mang theo", "Bình Mây", 5, 4);
  const events = ass.split("\n").filter(line => line.includes(",Caption,"));
  assert.ok(events.length > 1);
  assert.match(events.at(-1) ?? "", /0:00:04\.00/);
  assert.ok(!ass.includes("{\\pos(1080,1920)}"));
  const left = captionPoint.x - (12 * 51 + 18) / 2;
  const right = captionPoint.x + (12 * 51 + 18) / 2;
  assert.ok(left >= safe.left && right <= frame.width - safe.right);
  assert.ok(captionPoint.y - 40 >= safe.top && captionPoint.y + 40 <= frame.height - safe.bottom);
  for (const event of events) assert.ok((event.split("}").at(-1)?.length ?? 100) <= 12);
});

test("Reference URLs accept only public platform video paths", () => {
  assert.equal(referenceUrl("https://www.youtube.com/shorts/abcdefghijk?si=x"), "https://www.youtube.com/shorts/abcdefghijk");
  assert.equal(referenceUrl("https://www.tiktok.com/@creator/video/123"), "https://www.tiktok.com/@creator/video/123");
  assert.throws(() => referenceUrl("https://youtube.com.example.org/shorts/abcdefghijk"));
  assert.throws(() => referenceUrl("https://user@youtube.com/shorts/abcdefghijk"));
});

test("Verbatim review dialogue is detected despite punctuation and casing", () => {
  assert.equal(hasReferenceDialogue("Một hai ba bốn năm sáu bảy tám chín.", "MỘT, hai ba bốn năm sáu bảy tám!"), true);
  assert.equal(hasReferenceDialogue("Một hai ba bốn năm sáu bảy tám chín.", "Một câu giới thiệu gốc cho sản phẩm."), false);
});
