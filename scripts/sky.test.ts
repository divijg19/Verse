import { test, expect } from "bun:test";
import { project, sidereal } from "../web/ts/sky";
import {
  aim,
  arc,
  home,
  projectDirection,
  rotate,
  type Direction,
} from "../web/ts/celestial";
import { formation } from "../web/ts/constellation";

test("slewing to any star keeps the dome rigid, including interrupted journeys", () => {
  const dot = (a: Direction, b: Direction) =>
    a.reduce((n, x, i) => n + x * b[i]!, 0);
  for (const portrait of [false, true]) {
    const stars = formation(portrait);
    let camera = home;
    for (const star of stars) {
      const path = arc(camera, aim(star));
      expect(path.angle).toBeLessThanOrEqual(Math.PI);
      const middle = path.at(0.45);
      for (const other of stars) {
        expect(dot(rotate(star, middle), rotate(other, middle))).toBeCloseTo(
          dot(star, other),
          10,
        );
      }
      const p = projectDirection(star, path.at(1), 1000);
      expect(Math.hypot(p.x, p.y)).toBeLessThan(1e-8);
      camera = middle;
    }
    expect(arc(camera, home).at(1)).toEqual(home);
  }
});

test("local sidereal time follows longitude and Earth's rotation", () => {
  const j2000 = Date.UTC(2000, 0, 1, 12);
  expect(sidereal(j2000, 0)).toBeCloseTo(280.46061837, 6);
  expect(sidereal(j2000, 90)).toBeCloseTo(10.46061837, 6);
  expect(sidereal(j2000 + 86400000, 0)).toBeCloseTo(281.4462657, 5);
});

test("overhead stars land at the centre, north is up, east left and the lower hemisphere hidden", () => {
  for (const latitude of [-90, -40, 0, 34, 90]) {
    const zenith = project(latitude, 48, 48, latitude)!;
    expect(zenith.x).toBeCloseTo(0);
    expect(zenith.y).toBeCloseTo(0);
    expect(project(latitude, 48, 228, -latitude)).toBeNull();
  }
  expect(project(0, 0, 90, 0)!.x).toBeCloseTo(-1);
  expect(project(0, 0, 0, 90)!.y).toBeCloseTo(-1);
  expect(project(0, 0, 315, 0)!.x).toBeGreaterThan(0);
});

test("the star catalog contains valid equatorial coordinates and magnitudes", async () => {
  const data = await Bun.file(
    new URL("../internal/sky/stars.csv", import.meta.url),
  ).text();
  const rows = data.trim().split("\n");
  expect(rows.length).toBe(3596);
  for (const row of rows) {
    const [ra, dec, mag, extra] = row.split(",").map(Number);
    expect(extra).toBeUndefined();
    expect(
      ra! >= 0 &&
        ra! < 360 &&
        Math.abs(dec!) <= 90 &&
        mag! >= -2 &&
        mag! <= 5.7,
    ).toBe(true);
  }
});
