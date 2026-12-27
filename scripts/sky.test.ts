import { test, expect } from "bun:test";
import { project, sidereal } from "../web/ts/sky";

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
