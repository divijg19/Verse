type Context = CanvasRenderingContext2D;
const tau = Math.PI * 2;

// Fixed seeds keep the same sky across visits and resolution changes.
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const rand = random(740);
const grid = Float32Array.from({ length: 65536 }, rand);
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y);
  const a = (j & 255) << 8,
    b = ((j + 1) & 255) << 8;
  const l = i & 255,
    r = (i + 1) & 255;
  const u = x - i,
    v = y - j;
  return (
    (grid[a + l]! * (1 - u) + grid[a + r]! * u) * (1 - v) +
    (grid[b + l]! * (1 - u) + grid[b + r]! * u) * v
  );
}
function clouds(x: number, y: number) {
  return (
    noise(x, y) * 0.45 +
    noise(x * 2.2, y * 2.2) * 0.26 +
    noise(x * 5, y * 5) * 0.16 +
    noise(x * 12, y * 12) * 0.09 +
    noise(x * 27, y * 27) * 0.04
  );
}
function layer(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
export function glow(
  ctx: Context,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
export function flare(
  ctx: Context,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  glow(ctx, 0, 0, r * 10, color + "24");
  glow(ctx, 0, 0, r * 4, color + "aa");
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, tau);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(tau / 4);
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, 0);
    ctx.lineTo(0, r * 6);
    ctx.lineTo(r * 0.32, 0);
    ctx.fill();
  }
  ctx.restore();
}

export function sky(w: number, h: number) {
  const ctx = layer(w, h),
    rng = random(381);
  ctx.fillStyle = "#030510";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 90; i++) {
    const x = rng(),
      y = 0.84 - 0.68 * x + (rng() - 0.5) * 0.6;
    glow(
      ctx,
      x * w,
      y * h,
      Math.min(w, h) * (0.06 + rng() * 0.27),
      i % 2 ? "#7236790a" : "#2d69c70c",
    );
  }
  for (let i = 0; i < (w * h) / 360; i++) {
    const x = rng() * w,
      y = rng() * h,
      s = rng() ** 6;
    ctx.globalAlpha = 0.25 + 0.7 * rng();
    if (s > 0.981) flare(ctx, x, y, 0.6 + rng(), i % 2 ? "#90bcff" : "#ffce9a");
    else {
      ctx.fillStyle = i % 4 ? "#bfd7ff" : "#ffdfbf";
      ctx.fillRect(x, y, 0.55 + s, 0.55 + s);
    }
  }
  return ctx.canvas;
}

/** A face-on dust disk. Warp the angular coordinate before sampling the
 * noise so that the dark lanes follow the arms as the disk turns. */
export async function spiral(size: number) {
  const ctx = layer(size),
    image = ctx.createImageData(size, size),
    d = image.data;
  const rng = random(274);
  let slice = performance.now();
  for (let j = 0; j < size; j++) {
    // Yield between scanlines on the detail pass so controls stay responsive.
    if (size > 384 && performance.now() - slice > 7) {
      await new Promise(requestAnimationFrame);
      slice = performance.now();
    }
    for (let i = 0; i < size; i++) {
      const x = (2 * i) / size - 1,
        y = (2 * j) / size - 1,
        r = Math.sqrt(x * x + y * y);
      if (r >= 1) continue;
      const a = Math.atan2(y, x) + Math.log(1 + r * 10) * 3.8;
      const u = r * Math.cos(a),
        v = r * Math.sin(a);
      const n = clouds(11 * u, 11 * v),
        fine = noise(x * 250, y * 250);
      const wave = Math.cos(2 * a + 4 * n + Math.sin(a * 3) * 0.32);
      const arms =
        (0.5 + 0.5 * wave) ** 3 +
        0.26 * (0.5 + 0.5 * Math.sin(4 * a + 6 * n)) ** 3;
      const dust = Math.max(0, (n - 0.33) * 3.8) ** 2 * (0.65 + fine);
      const fade = (1 - r) ** 2;
      const blue = (0.21 + arms * 1.8) * dust * fade * (1 - Math.exp(-5 * r));
      const core = (1.6 + 1.7 * n) * Math.exp(-8 * r) * (0.15 + dust * 0.7);
      const rose = Math.max(0, noise(x * 28, y * 28) - 0.63) * blue;
      const k = 4 * (j * size + i);
      d[k] = blue * 109 + core * 260 + rose * 650;
      d[k + 1] = blue * 144 + core * 157 + rose * 40;
      d[k + 2] = blue * 255 + core * 103 + rose * 310;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(size / 2, size / 2);
  for (let i = 0; i < size * 64; i++) {
    const r = rng() ** 1.4 * 0.94;
    const a =
      (i % 2) * Math.PI -
      1 -
      Math.log(1 + 10 * r) * 3.8 +
      (rng() + rng() + rng() - 1.5) * (i % 3 ? 1.1 : 6);
    const x = (r * Math.cos(a) * size) / 2,
      y = (r * Math.sin(a) * size) / 2;
    const s = (0.4 + rng() ** 9 * 1.45) * Math.min(1, Math.sqrt(size / 950));
    ctx.globalAlpha = (1 - r) * rng();
    ctx.fillStyle = i % 5 === 0 || r < 0.23 ? "#ffce9a" : "#a8ceff";
    ctx.fillRect(x, y, s, s);
    if (i % 310 === 0)
      glow(ctx, x, y, 3 + rng() * 13, i % 3 ? "#649dff99" : "#ff83b499");
  }
  ctx.globalAlpha = 1;
  glow(ctx, 0, 0, size * 0.15, "#ffa66099");
  glow(ctx, 0, 0, size * 0.048, "#ffdbad");
  return ctx.canvas;
}

// Bake a seamless longitude map and fixed lighting once per visit. Turning
// the planet only shifts the sampled column, keeping the terminator still.
export function world(kind: number, color: string) {
  const size = 384,
    ctx = layer(size),
    image = ctx.createImageData(size, size);
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const columns = 1024;
  const terrain = new Float32Array(size * columns);
  const longitude = new Uint16Array(size * size);
  const light = new Float32Array(size * size);
  const rim = new Float32Array(size * size);
  for (let j = 0; j < size; j++) {
    const y = (2 * j) / size - 1,
      radius = Math.sqrt(1 - y * y);
    for (let i = 0; i < columns; i++) {
      const lon = (i * tau) / columns;
      const u = Math.sin(lon) * radius,
        v = Math.cos(lon) * radius;
      const n = clouds(u * 5 + kind * 4, y * 6 + v * 2);
      const band = 0.5 + 0.5 * Math.sin(y * 59 + n * 8 + noise(u * 3, y * 9));
      terrain[j * columns + i] = kind % 3 === 1 ? n * 0.6 + band * 0.4 : n;
    }
  }
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (2 * i) / size - 1,
        y = (2 * j) / size - 1,
        z2 = 1 - x * x - y * y;
      if (z2 < 0) continue;
      const z = Math.sqrt(z2),
        k = j * size + i;
      longitude[k] = Math.round((1 + Math.atan2(x, z) / tau) * columns);
      const sun = Math.max(0, z * 0.48 - x * 0.8 - y * 0.46);
      light[k] = 0.035 + sun ** 0.7;
      rim[k] = (1 - z) ** 3 * (0.12 + sun);
      image.data[k * 4 + 3] = 255;
    }
  let last = NaN;
  return (phase: number) => {
    const shift = Math.round((phase * columns) / tau);
    if (last === shift) return ctx.canvas;
    last = shift;
    for (let k = 0; k < light.length; k++) {
      if (!light[k]) continue;
      const height =
        terrain[
          Math.floor(k / size) * columns +
            ((longitude[k]! + shift) & (columns - 1))
        ]!;
      const cloud = Math.max(0, height - 0.55) * 390;
      for (let c = 0; c < 3; c++) {
        image.data[k * 4 + c] =
          (rgb[c]! * (0.28 + height * 1.15) + cloud) * light[k]! +
          rim[k]! * 210 +
          (c + 1) * 3;
      }
    }
    ctx.putImageData(image, 0, 0);
    return ctx.canvas;
  };
}
