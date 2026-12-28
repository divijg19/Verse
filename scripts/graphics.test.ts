import { expect, test } from "bun:test";
import { resolution, surfaces } from "../web/ts/cosmos-renderer";
import { flight, progressAt, type Scene } from "../web/ts/cosmos-navigation";
import { galaxyAt, regionAt } from "../web/ts/universe";

test("rendering steps down under load and recovers only after stable frames", () => {
  const r = resolution();
  for (let i = 0; i < 7; i++) expect(r.sample(55, false)).toBe(false);
  expect(r.sample(1000, false)).toBe(false);
  for (let i = 0; i < 30; i++) r.sample(55, true);
  expect(r.quality).toBeCloseTo(0.64);
  for (let i = 0; i < 300; i++) r.sample(16, true);
  expect(r.quality).toBeCloseTo(0.64);
  for (let i = 0; i < 600; i++) r.sample(33, false);
  expect(r.quality).toBe(1);
  for (const dpr of [1, 2, 3]) {
    const { width, height, bytes } = surfaces(3840, 2160, dpr, r.quality);
    expect(bytes).toBeLessThanOrEqual(28800000);
    expect(width / height).toBeCloseTo(16 / 9, 2);
  }
});

test("reversing a flight preserves the current camera progress", () => {
  const field: Scene = {
    region: regionAt(galaxyAt(0, 0, 0), 0),
    level: "field",
    index: 0,
    system: 0,
    turn: 0,
    tilt: 0,
    zoom: 1,
    time: 0,
  };
  const galaxy: Scene = { ...field, level: "galaxy" };
  const point = { x: 10, y: 50 };
  const into = flight(field, galaxy, point, false, undefined, undefined, 0);
  const back = flight(galaxy, field, point, true, 0, into, 500);
  expect(progressAt(into, 500) + progressAt(back, 500)).toBe(1);
  expect(progressAt(back, 860)).toBe(1);
});
