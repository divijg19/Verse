import { expect, test } from "bun:test";
import {
  galaxyAt,
  identity,
  regionAt,
  starMap,
  workGroups,
} from "../web/ts/universe";

test("dense galaxies preserve every work and isolate a located identity", () => {
  const works = Array.from({ length: 5000 }, (_, i) => identity(`public-${i}`));
  const indices = works.flatMap((w, i) => (w.address === "0:0:0" ? [i] : []));
  expect(indices.length).toBeGreaterThan(500);
  const groups = workGroups(indices, works);
  expect(groups.length).toBeLessThanOrEqual(10);
  expect(groups.flat().sort((a, b) => a - b)).toEqual(indices);
  for (const i of indices) {
    const pinned = workGroups(indices, works, i);
    expect(pinned[0]).toEqual([i]);
    expect(pinned.length).toBeLessThanOrEqual(11);
  }
});

test("the field evicts distant sectors and regenerates their exact contents", () => {
  const field = starMap();
  const origin = field(0, 0);
  const shapes = new Set<string>();
  for (let i = -250; i <= 250; i++) {
    const sample = field(i, -i);
    expect(sample.length).toBe(25 * 5);
    expect(new Set(sample.map((g) => g.address)).size).toBe(sample.length);
    expect(field(i + 0.1, -i - 0.1)).toBe(sample);
    for (const g of sample) shapes.add(g.shape);
  }
  expect(shapes.size).toBe(7);
  const restored = field(0, 0);
  expect(restored[0]).not.toBe(origin[0]);
  expect(restored).toEqual(origin);
});

test("adjacent sectors never repeat a design, even across the origin", () => {
  const field = starMap();
  for (let x = -3; x <= 3; x++)
    for (let y = -3; y <= 3; y++) {
      const near = field(x, y).filter(
        (g) => Math.abs(g.x - x) < 1.5 && Math.abs(g.y - y) < 1.5,
      );
      const local = near.filter(
        (g) => Math.abs(g.x - x) < 0.5 && Math.abs(g.y - y) < 0.5,
      );
      expect(local.length).toBe(5);
      for (const g of local)
        expect(near.filter((other) => other.design === g.design).length).toBe(
          1,
        );
    }
});

test("revisiting a region reproduces its systems, orbits and phenomena", () => {
  const catalogue = new Set<number>();
  const planets = new Set<number>();
  let destinations = 0;
  const counts = new Set<number>(),
    worlds = new Set<string>(),
    sights = new Set<string>();
  for (let col = 0; col < 5; col++)
    for (let slot = 0; slot < 5; slot++) {
      const galaxy = galaxyAt(col, 0, slot);
      expect(
        new Set([...regionAt(galaxy, 0).sights, ...regionAt(galaxy, 1).sights])
          .size,
      ).toBe(5);
      catalogue.add(galaxy.design);
      destinations++;
      for (let i = 0; i < 2; i++) {
        const region = regionAt(galaxy, i);
        const remote = regionAt(galaxyAt(col - 500, 0, slot), i);
        expect(region).toEqual({ ...remote, galaxy });
        destinations += region.systems.length + region.sights.length;
        expect(new Set(region.sights).size).toBe(region.sights.length);
        for (const kind of region.sights) sights.add(kind);
        for (const star of region.systems) {
          counts.add(star.worlds.length);
          destinations += star.worlds.length;
          expect(new Set(star.worlds.map((w) => w.kind)).size).toBe(
            star.worlds.length,
          );
          for (const body of star.worlds) {
            planets.add(body.seed);
            worlds.add(body.type);
          }
        }
      }
    }
  expect(catalogue.size).toBe(25);
  expect(planets.size).toBe(300);
  expect(destinations).toBe(550);
  expect(counts.size).toBe(6);
  expect(worlds.size).toBe(8);
  expect(sights.size).toBe(11);
});

test("published identities survive insertion, reordering and sector eviction", () => {
  expect(identity("public-42")).toMatchObject({
    seed: 2734502232,
    address: "0:0:2",
    type: "Planetary nebula",
    angle: 3.106764997986714,
    radius: 0.34952093194937334,
  });
  const ids = Array.from({ length: 250 }, (_, i) => `public-${i}`);
  const before = new Map(ids.map((id) => [id, identity(id)]));
  const field = starMap();
  const types = new Set<string>(),
    hosts = new Set<string>();
  for (const id of ["another-work", ...ids.reverse()]) {
    const work = identity(id);
    if (before.has(id)) expect(work).toEqual(before.get(id)!);
    expect(
      field(work.col, work.row).some((g) => g.address === work.address),
    ).toBe(true);
    types.add(work.type);
    hosts.add(work.address);
  }
  expect(types.size).toBeGreaterThan(12);
  expect(hosts.size).toBeGreaterThan(30);
});
