import { random } from "./galaxy";

// Separate streams per address: adding a work or visiting another sector
// never advances the generator for an existing destination.
export function seedOf(address: string) {
  let n = 2166136261;
  for (let i = 0; i < address.length; i++)
    n = Math.imul(n ^ address.charCodeAt(i), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}
const tau = 2 * Math.PI;
const pick = <T>(rng: () => number, values: readonly T[]) =>
  values[Math.floor(rng() * values.length)]!;
const shapes = [
  "Spiral",
  "Interacting",
  "Elliptical",
  "Barred spiral",
  "Irregular",
  "Lenticular",
  "Dwarf",
] as const;
const local = [
  {
    x: -0.26,
    y: 0.14,
    z: 3.12,
    roll: -0.54,
    r: 0.18,
    pitch: 1.05,
    name: "V–01",
  },
  {
    x: 0.22,
    y: -0.17,
    z: 3.28,
    roll: 0.76,
    r: 0.14,
    pitch: 0.55,
    name: "V–17",
  },
  {
    x: 0.21,
    y: 0.14,
    z: 4.25,
    roll: -1.12,
    r: 0.085,
    pitch: 0.85,
    name: "V–36",
  },
];
// Each row describes one galaxy: morphology, dust light and the number
// of planets around its four stars. Each pair of regions holds 12 worlds.
const catalogue = [
  [0, "#847bff", "3333"],
  [1, "#ff8464", "1245"],
  [2, "#ffc079", "6222"],
  [4, "#4ddbad", "2451"],
  [5, "#ff8dbe", "3432"],
  [3, "#ffac56", "4233"],
  [6, "#96d6ff", "1623"],
  [0, "#ec668f", "2514"],
  [5, "#7eb9ff", "5124"],
  [1, "#c897ff", "3225"],
  [4, "#ffa08d", "4413"],
  [2, "#efbd91", "2631"],
  [3, "#84e4d2", "2244"],
  [6, "#ef70cd", "3324"],
  [0, "#6eafff", "5241"],
  [2, "#ff9771", "1353"],
  [5, "#a79be7", "2433"],
  [1, "#59cee6", "4125"],
  [3, "#ff82a6", "3216"],
  [4, "#c2a3ff", "5331"],
  [6, "#ffbd76", "3522"],
  [0, "#70ffe2", "4341"],
  [4, "#88b8ff", "2154"],
  [3, "#c485ff", "3144"],
  [2, "#efe0b2", "4233"],
] as const;

// Place the larger galaxies first. Best-of-sample spacing keeps the faint
// neighbours out from under their hit areas, including on narrow phones.
function sector(col: number, row: number) {
  const key = `${col}:${row}`;
  const count = 5;
  const rng = random(seedOf("position/" + key));
  const entries: Galaxy[] = [];
  for (let i = 0; i < count; i++) {
    let x = 0,
      y = 0,
      best = -1;
    for (let j = 0; j < 24; j++) {
      const u = col + (rng() - 0.5) * (i < 3 ? 0.58 : 0.84);
      const v = row + (rng() - 0.5) * (i < 3 ? 0.36 : 0.54);
      if (j > 0 && v - row < -0.16 && Math.abs(u - col) > 0.29) continue;
      let distance = Infinity;
      for (const g of entries)
        distance = Math.min(distance, (g.x - u) ** 2 + (g.y - v) ** 2);
      if (distance > best) {
        x = u;
        y = v;
        best = distance;
      }
    }
    entries.push(createGalaxy(col, row, i, x, y));
  }
  return entries;
}
function createGalaxy(
  col: number,
  row: number,
  slot: number,
  x: number,
  y: number,
) {
  // Five horizontal or vertical steps cover the catalogue. Offset the
  // diagonals independently so clusters split up as the camera moves.
  const group = (((col + (slot % 2 ? 2 : -2) * row) % 5) + 5) % 5;
  const design = group * 5 + slot;
  const [morphology, accent] = catalogue[design]!;
  const address = `${col}:${row}:${slot}`,
    seed = seedOf(`galaxy/${design}`),
    rng = random(seed);
  const home = local[design];
  const shape = shapes[morphology];
  const major = slot < 3;
  return {
    address,
    design,
    accent,
    seed,
    shape,
    major,
    x: col === 0 && row === 0 && home ? home.x : x,
    y: col === 0 && row === 0 && home ? home.y : y,
    z: home?.z ?? (major ? 2.8 : 4) + rng() * 2,
    roll: home?.roll ?? tau * rng(),
    pitch: home?.pitch ?? 0.26 + rng() * 1.14,
    r: major ? (home?.r ?? 0.11 + 0.075 * rng()) : 0.046 + 0.03 * rng(),
    name: home?.name ?? `V–${40 + design}`,
  };
}
export type Galaxy = ReturnType<typeof createGalaxy>;
export function galaxyAt(col: number, row: number, slot: number) {
  return sector(col, row)[slot]!;
}

// Only retain the camera neighbourhood, even after a very long flight.
export function starMap() {
  const cells = new Map<string, Galaxy[]>();
  let column = NaN,
    row = NaN,
    nearby: Galaxy[] = [];
  return (x: number, y: number) => {
    const cx = Math.round(x),
      cy = Math.round(y);
    if (cx === column && cy === row) return nearby;
    column = cx;
    row = cy;
    const keep = new Set<string>();
    nearby = [];
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const i = cx + dx,
          j = cy + dy;
        const key = `${i}:${j}`;
        keep.add(key);
        let galaxies = cells.get(key);
        if (!galaxies) {
          galaxies = sector(i, j);
          cells.set(key, galaxies);
        }
        nearby.push(...galaxies);
      }
    for (const key of cells.keys()) if (!keep.has(key)) cells.delete(key);
    return nearby;
  };
}

const materials = [
  ["Volcanic world", "#be4923"],
  ["Gas giant", "#edbd78"],
  ["Desert world", "#c0784e"],
  ["Ocean world", "#287eab"],
  ["Ice giant", "#89cbdf"],
  ["Frozen world", "#a4d6ff"],
  ["Rocky world", "#ae8b81"],
  ["Gas giant", "#b27d99"],
  ["Terrestrial world", "#729c87"],
] as const;
export function planet(seed: number, orbit = 0.5, material?: number) {
  const rng = random(seed);
  const kind =
    material ??
    pick(
      rng,
      orbit < 0.3 ? [0, 2, 6] : orbit > 0.7 ? [1, 4, 5, 7] : [1, 2, 3, 6, 8],
    );
  const [type, color] = materials[kind]!;
  const giant = kind % 3 === 1;
  const ringed = rng() < (giant ? 0.62 : 0.07);
  return {
    seed,
    kind,
    color,
    ringed,
    type,
    moons: Math.floor(rng() * (giant ? 4 : 3)),
    size: (giant ? 13 : 8) + rng() * 3,
  };
}
const stars = [
  ["Red dwarf", "#ff935e", 0.034],
  ["Amber dwarf", "#ffbf75", 0.049],
  ["Yellow dwarf", "#ffe2a8", 0.054],
  ["Blue giant", "#96ceff", 0.073],
  ["White dwarf", "#e1edff", 0.026],
  ["Red giant", "#ff744f", 0.085],
] as const;
const phenomena = [
  "Nebula",
  "Star cluster",
  "Reflection nebula",
  "Planetary nebula",
  "Stellar nursery",
  "Supernova remnant",
  "Black hole",
  "Pulsar",
  "Comet",
  "Dark nebula",
  "Rogue planet",
] as const;
export type Phenomenon = (typeof phenomena)[number];
const opening = [0, 3, 1, 2, 8, 4, 6, 7, 5];
export function regionAt(galaxy: Galaxy, number: number) {
  if (number !== 0 && number !== 1)
    throw new RangeError("Unknown stellar region");
  const keyBase = galaxy.design === 0 ? "0:0:0" : `galaxy/${galaxy.design}`;
  const seed = seedOf(`${keyBase}/region/${number}`);
  const home = galaxy.design === 0 && number === 0;
  const split = galaxy.design % 4 === 0 ? 3 : 2;
  const systems = Array.from(
    { length: number === 0 ? split : 4 - split },
    (_, i) => {
      const key = `${keyBase}/${number}/${i}`;
      const source = random(seedOf(key));
      const star = pick(
        source,
        galaxy.shape === "Elliptical"
          ? [0, 0, 1, 2, 4, 5]
          : [0, 0, 0, 1, 1, 2, 3, 4, 5],
      );
      const [type, color, radius] = stars[star]!;
      const count = Number(catalogue[galaxy.design]![2][number * split + i]);
      const used = new Set<number>();
      const worlds = Array.from({ length: count }, (_, j) => {
        const seed = seedOf(`${key}/${j}`);
        const orbit = (j + 0.5) / count;
        let body = planet(seed, orbit, home ? opening[i * 3 + j] : undefined);
        for (let n = 1; !home && n <= 6 && used.has(body.kind); n++)
          body = planet(seedOf(`${key}/${j}/${n}`), orbit);
        used.add(body.kind);
        return body;
      });
      return {
        type,
        color,
        radius,
        worlds,
        binary: home ? i === 1 : source() < 0.32,
        belt: source() < 0.52,
        phase: source() * tau,
      };
    },
  );
  const pool: Phenomenon[] = [
    "Nebula",
    "Star cluster",
    "Reflection nebula",
    "Stellar nursery",
    "Comet",
    "Planetary nebula",
    "Dark nebula",
    "Rogue planet",
  ];
  // Draw without replacement across both regions, even when entering the
  // second region directly. Space the rarer encounters across the catalogue.
  const rng = random(seedOf(`${keyBase}/sights`));
  const all: Phenomenon[] =
    galaxy.design === 0
      ? ["Black hole", "Nebula", "Star cluster", "Comet", "Rogue planet"]
      : [];
  if (galaxy.design % 4 !== 0)
    all.push(
      (["Black hole", "Pulsar", "Supernova remnant"] as const)[
        galaxy.design % 3
      ]!,
    );
  while (all.length < 5)
    all.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
  const boundary = galaxy.design % 2 === 0 ? 3 : 2;
  const sights = number === 0 ? all.slice(0, boundary) : all.slice(boundary);
  return { galaxy, number, seed, systems, sights };
}
export function identity(id: string) {
  const seed = seedOf(`work/${id}`),
    rng = random(seed);
  // Bias toward the opening neighbourhood without tying the orbit to
  // the collection size. Generate the host's coordinates only on approach.
  const span = rng() < 0.5 ? 0 : Math.floor(1 + rng() ** 3 * 64);
  const col = Math.round((rng() * 2 - 1) * span),
    row = Math.round((rng() * 2 - 1) * span);
  const slot = Math.floor(rng() * (span ? 5 : 3));
  const address = `${col}:${row}:${slot}`;
  const body = planet(seed, rng());
  const type = pick(rng, [
    "Star",
    "Binary",
    "Spiral galaxy",
    "Ringed planet",
    "World",
    ...phenomena,
  ] as const);
  const color = pick(rng, stars)[1];
  return {
    seed,
    type,
    address,
    col,
    row,
    slot,
    body,
    color,
    angle: rng() * tau,
    radius: 0.21 + 0.49 * rng(),
    phase: rng() * tau,
  };
}

// Group in orbital coordinates so membership stays stable as the camera turns.
// The located work always has its own button, even in a dense group.
export function workGroups(
  indices: number[],
  works: readonly { angle: number; radius: number }[],
  located?: number,
) {
  const groups: number[][] = [];
  const point = (i: number) => {
    const { angle, radius } = works[i]!;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  };
  const centres: ReturnType<typeof point>[] = [];
  for (const i of indices) {
    if (i === located) continue;
    const p = point(i);
    let nearest = 0,
      distance = Infinity;
    centres.forEach((centre, j) => {
      const d = (p.x - centre.x) ** 2 + (p.y - centre.y) ** 2;
      if (d < distance) {
        nearest = j;
        distance = d;
      }
    });
    if (groups.length >= 10 || (indices.length > 10 && distance < 0.2 ** 2))
      groups[nearest]!.push(i);
    else {
      groups.push([i]);
      centres.push(p);
    }
  }
  if (located !== undefined && indices.includes(located))
    groups.unshift([located]);
  return groups;
}
