import assert from "node:assert/strict";
import { test } from "node:test";

import {
  applyHomography,
  composite,
  estimateAspect,
  fitContent,
  invert,
  movableAxes,
  unitSquareToQuad,
  type Pixels,
  type Quad,
} from "./index.ts";

const solid = (width: number, height: number, [r, g, b, a = 255]: number[]): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([r, g, b, a], i);
  return { width, height, data };
};
const pixel = (image: Pixels, x: number, y: number) => Array.from(image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3));

test("unitSquareToQuad maps the unit square's corners onto the quad", () => {
  const quad: Quad = [{ x: 120, y: 40 }, { x: 480, y: 90 }, { x: 440, y: 610 }, { x: 60, y: 520 }];
  const m = unitSquareToQuad(quad);
  for (const [u, v, i] of [[0, 0, 0], [1, 0, 1], [1, 1, 2], [0, 1, 3]]) {
    const p = applyHomography(m, u, v);
    assert.ok(Math.abs(p.x - quad[i].x) < 1e-9 && Math.abs(p.y - quad[i].y) < 1e-9);
  }
  const back = applyHomography(invert(m), 440, 610);
  assert.ok(Math.abs(back.x - 1) < 1e-9 && Math.abs(back.y - 1) < 1e-9);
});

test("estimateAspect recovers a rectangle's shape from a perspective view", () => {
  const width = 1536;
  const height = 1024;
  const focal = 1400;
  // A 3:2 rectangle, turned 35° about the vertical axis and tipped back 20°.
  const yaw = (35 * Math.PI) / 180;
  const pitch = (20 * Math.PI) / 180;
  const project = (x: number, y: number) => {
    const x1 = x * Math.cos(yaw);
    const z1 = x * Math.sin(yaw);
    const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
    const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch) + 5;
    return { x: width / 2 + (focal * x1) / z2, y: height / 2 + (focal * y2) / z2 };
  };
  const quad: Quad = [project(-1.5, -1), project(1.5, -1), project(1.5, 1), project(-1.5, 1)];
  assert.ok(Math.abs(estimateAspect(quad, width, height) - 1.5) < 0.01);

  // Head-on, the estimate is simply the ratio of the sides.
  const flat: Quad = [{ x: 100, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 900 }, { x: 100, y: 900 }];
  assert.ok(Math.abs(estimateAspect(flat, 1024, 1536) - 0.5) < 1e-6);
});

test("fitContent crops for cover and letterboxes for contain", () => {
  // A 200×100 design on a square surface.
  assert.deepEqual(fitContent(200, 100, 1, "cover", 0.5, 0.5), { x: 50, y: 0, width: 100, height: 100 });
  assert.deepEqual(fitContent(200, 100, 1, "contain", 0.5, 0.5), { x: 0, y: -50, width: 200, height: 200 });
  assert.deepEqual(fitContent(200, 100, 1, "fill", 0.5, 0.5), { x: 0, y: 0, width: 200, height: 100 });
  assert.equal(fitContent(200, 100, 1, "cover", 0, 0.5).x, 0);
});

test("movableAxes reports only the axes that have room to move", () => {
  const surface = { width: 100, height: 100 };
  // A wide design on a square surface is cropped at the sides, or letterboxed above and below.
  assert.deepEqual(movableAxes({ width: 200, height: 100 }, surface, 1, "cover"), { x: true, y: false });
  assert.deepEqual(movableAxes({ width: 200, height: 100 }, surface, 1, "contain"), { x: false, y: true });
  assert.deepEqual(movableAxes({ width: 200, height: 100 }, surface, 1, "fill"), { x: false, y: false });
  // A design that is off by less than a pixel of the surface has nowhere to go.
  assert.deepEqual(movableAxes({ width: 1001, height: 1000 }, surface, 1, "cover"), { x: false, y: false });
});

test("composite adds content where the matte allows and leaves the rest of the scene alone", () => {
  const scene = solid(40, 40, [10, 20, 30]);
  // The surface occupies x 10–30, y 10–30; the matte covers exactly that.
  for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) scene.data.set([0, 0, 0, 255], (y * 40 + x) * 4);
  const matte = solid(20, 20, [255, 255, 255]);
  matte.data.set([128, 128, 128, 255], 0); // a half-strength pixel at the surface's top-left
  const quad: Quad = [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 30 }, { x: 10, y: 30 }];

  const out = composite({ scene, matte, matteX: 10, matteY: 10, quad, aspect: 1, content: solid(8, 8, [200, 100, 50]) });
  assert.deepEqual(pixel(out, 20, 20), [200, 100, 50]);
  assert.deepEqual(pixel(out, 10, 10), [100, 50, 25]);
  assert.deepEqual(pixel(out, 5, 5), [10, 20, 30]);
  assert.deepEqual(pixel(scene, 20, 20), [0, 0, 0], "the scene passed in is not modified");

  // A wide design fitted inside a square surface leaves bars in the background colour.
  const fitted = composite({
    scene, matte, matteX: 10, matteY: 10, quad, aspect: 1,
    content: solid(80, 20, [200, 100, 50]), fit: "contain", background: [0, 0, 255],
  });
  assert.deepEqual(pixel(fitted, 20, 12), [0, 0, 255]);
  assert.deepEqual(pixel(fitted, 20, 20), [200, 100, 50]);
});

test("composite maps the design's corners to the quad's corners", () => {
  const scene = solid(64, 64, [0, 0, 0]);
  const matte = solid(64, 64, [255, 255, 255]);
  // A 2×2 design: red, green / blue, white.
  const content: Pixels = {
    width: 2,
    height: 2,
    data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]),
  };
  // The surface is turned a quarter clockwise: its top-left is at the photo's top-right.
  const quad: Quad = [{ x: 64, y: 0 }, { x: 64, y: 64 }, { x: 0, y: 64 }, { x: 0, y: 0 }];
  const out = composite({ scene, matte, matteX: 0, matteY: 0, quad, aspect: 1, content, fit: "fill" });
  assert.deepEqual(pixel(out, 60, 3), [255, 0, 0]);
  assert.deepEqual(pixel(out, 60, 60), [0, 255, 0]);
  assert.deepEqual(pixel(out, 3, 3), [0, 0, 255]);
  assert.deepEqual(pixel(out, 3, 60), [255, 255, 255]);
});

test("composite keeps a cutout transparent except where the content shows", () => {
  const scene = solid(20, 20, [0, 0, 0, 0]); // fully transparent
  const matte = solid(10, 10, [255, 255, 255]);
  matte.data.set([64, 64, 64, 255], 0);
  const quad: Quad = [{ x: 5, y: 5 }, { x: 15, y: 5 }, { x: 15, y: 15 }, { x: 5, y: 15 }];
  const out = composite({ scene, matte, matteX: 5, matteY: 5, quad, aspect: 1, content: solid(4, 4, [200, 100, 50]) });
  const alpha = (x: number, y: number) => out.data[(y * 20 + x) * 4 + 3];
  assert.equal(alpha(2, 2), 0);
  assert.equal(alpha(10, 10), 255);
  assert.equal(alpha(5, 5), 64);
});
