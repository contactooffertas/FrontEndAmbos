import { test } from "node:test";
import assert from "node:assert/strict";
import { blackBarBounds, fitForFrame, isUserImage } from "../app/lib/imageFraming.ts";

function fixture(w, h, color) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    data.set(color(x, y), (y * w + x) * 4);
  return blackBarBounds(data, w, h);
}
const black = [3, 3, 3, 255];
const photo = [73, 142, 202, 255];

test("one-sided black strip like a photo pasted into a square", () => {
  assert.deepEqual(fixture(160, 160, (_, y) => y < 60 ? black : photo),
    { x: 0, y: 60, width: 160, height: 100 });
});
test("letterboxing on top and bottom", () => {
  assert.deepEqual(fixture(160, 120, (_, y) => y < 20 || y >= 100 ? black : photo),
    { x: 0, y: 20, width: 160, height: 80 });
});
test("pillarboxing left and right", () => {
  assert.deepEqual(fixture(180, 120, (x) => x < 22 || x >= 158 ? black : photo),
    { x: 22, y: 0, width: 136, height: 120 });
});
test("black borders on all sides", () => {
  assert.deepEqual(fixture(150, 120, (x, y) => x < 15 || x >= 135 || y < 12 || y >= 108 ? black : photo),
    { x: 15, y: 12, width: 120, height: 96 });
});
test("normal photo, white borders, transparency, black photo and soft dark gradients stay intact", () => {
  assert.equal(fixture(160, 160, () => photo), null);
  assert.equal(fixture(160, 160, (_, y) => y < 20 ? [255, 255, 255, 255] : photo), null);
  assert.equal(fixture(160, 160, (_, y) => y < 20 ? [0, 0, 0, 0] : photo), null);
  assert.equal(fixture(160, 160, () => black), null);
  assert.equal(fixture(160, 160, (_, y) => [y, y, y, 255]), null);
});
test("a dark foreground object does not count as a uniform border", () => {
  assert.equal(fixture(160, 160, (x, y) => y < 40 && x < 120 ? black : photo), null);
});
test("small images and very thin dark lines remain unchanged", () => {
  assert.equal(fixture(8, 12, () => black), null);
  assert.equal(fixture(160, 160, (_, y) => y < 2 ? black : photo), null);
});
test("square framing centers photos, protects unusually wide or tall logos", () => {
  assert.equal(fitForFrame(160, 100, 100, 100), "cover");
  assert.equal(fitForFrame(300, 80, 100, 100), "contain");
  assert.equal(fitForFrame(75, 300, 100, 100), "contain");
  assert.equal(fitForFrame(160, 100, 160, 100), "cover");
});
test("only user media is inspected", () => {
  assert.equal(isUserImage("https://res.cloudinary.com/example/image/upload/v1/p.jpg"), true);
  assert.equal(isUserImage("blob:local"), true);
  assert.equal(isUserImage("data:image/jpeg;base64,abc"), true);
  assert.equal(isUserImage("/assets/navbarbolsa.png"), false);
  assert.equal(isUserImage("https://ui-avatars.com/api/?name=Maria"), false);
  assert.equal(isUserImage("https://example.com/logo.svg"), false);
});
