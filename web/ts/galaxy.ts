type Context = CanvasRenderingContext2D;
const tau = Math.PI * 2;

// Fixed seeds keep the same sky across visits and resolution changes.
export function random(seed: number) {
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

// A warped density field: narrow luminous strands divide large empty regions.
// Bake the expensive noise once, independently of the moving foreground.
export async function filaments(size: number) {
  const ctx = layer(size),
    image = ctx.createImageData(size, size);
  const rng = random(138);
  let slice = performance.now();
  for (let j = 0; j < size; j++) {
    if (size > 256 && performance.now() - slice > 5) {
      await new Promise(requestAnimationFrame);
      slice = performance.now();
    }
    for (let i = 0; i < size; i++) {
      const x = i / size,
        y = j / size;
      const warp = clouds(x * 4, y * 4);
      const n = clouds(5 * x + warp, 5 * y + warp * 0.7);
      const fine = clouds(27 * x + 3 * n, 27 * y + 2 * warp);
      const strand = Math.abs(n - 0.5 + (fine - 0.5) * 0.23);
      const edge = Math.min(1, 9 * Math.min(x, y, 1 - x, 1 - y));
      const light =
        edge *
        (0.1 + 0.9 * warp) *
        (0.32 + fine) ** 3 *
        (0.5 + rng()) *
        (36 * Math.exp(-strand * 13) + 48 * Math.exp(-strand * 95));
      const k = (j * size + i) * 4;
      image.data[k] = light * (0.22 + warp * 0.83);
      image.data[k + 1] = light * 0.74;
      image.data[k + 2] = light * (1.68 - warp);
      image.data[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return ctx.canvas;
}

export function sky(w: number, h: number) {
  const ctx = layer(w, h),
    rng = random(381);
  ctx.fillStyle = "#010208";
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
      i % 2 ? "#5c353707" : "#2d69c709",
    );
  }
  for (let i = 0; i < (w * h) / 230; i++) {
    const x = rng() * w,
      y = rng() * h,
      s = rng() ** 6;
    ctx.globalAlpha = 0.12 + 0.67 * rng();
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
      const n = clouds(11 * u, 11 * v) * 0.63 + clouds(21 * x, 21 * y) * 0.37,
        fine = noise(x * 250, y * 250);
      const wave = Math.cos(2 * a + 4 * n + Math.sin(a * 3) * 0.32);
      const arms =
        (0.5 + 0.5 * wave) ** 3 +
        0.26 * (0.5 + 0.5 * Math.sin(4 * a + 6 * n)) ** 3;
      const dust = Math.max(0, (n - 0.32) * 3.4) ** 2 * (0.55 + fine);
      const fade = (1 - r) ** 2;
      const blue = (0.42 + arms * 1.65) * dust * fade * (1 - Math.exp(-5 * r));
      const core = (1.6 + 1.7 * n) * Math.exp(-8 * r) * (0.15 + dust * 0.7);
      const rose = Math.max(0, noise(x * 28, y * 28) - 0.63) * blue;
      const k = 4 * (j * size + i);
      d[k] = blue * 97 + core * 246 + rose * 710;
      d[k + 1] = blue * 158 + core * 158 + rose * 63;
      d[k + 2] = blue * 234 + core * 78 + rose * 310;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(size / 2, size / 2);
  for (let i = 0; i < size * 64; i++) {
    if (size > 384 && i % 512 === 0 && performance.now() - slice > 5) {
      await new Promise(requestAnimationFrame);
      slice = performance.now();
    }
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

// Both renderers sample the same seamless surface. Alpha stores emission
// rather than opacity, so lava remains visible on the night side.
export type Surface = {
  size: number;
  columns: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
};
function* terrainMap(kind: number, color: string, seed: number, size: number) {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const columns = size <= 128 ? 256 : size <= 320 ? 512 : 1024;
  const pixels = new Uint8ClampedArray(size * columns * 4);
  const rng = random(seed);
  const frequency = 3.5 + rng() * 3,
    bands = 33 + rng() * 48;
  const warm = (rng() - 0.5) * 0.38;
  const storm = rng() * 2 - 1,
    latitude = rng() * 0.8 - 0.4;
  const giant = kind % 3 === 1;
  const sin = new Float32Array(columns),
    cos = new Float32Array(columns);
  for (let i = 0; i < columns; i++) {
    sin[i] = Math.sin((i * tau) / columns);
    cos[i] = Math.cos((i * tau) / columns);
  }
  const red = rgb[0]! * (1 + warm),
    green = rgb[1]!,
    blue = rgb[2]! * (1 - warm);
  let start = performance.now();
  for (let j = 0; j < size; j++) {
    if (size > 128 && performance.now() - start > 5) {
      yield;
      start = performance.now();
    }
    const y = (2 * j) / size - 1,
      radius = Math.sqrt(1 - y * y);
    for (let i = 0; i < columns; i++) {
      const u = sin[i]! * radius,
        v = cos[i]! * radius;
      const n = clouds(
        u * frequency + (seed & 65535) / 256,
        y * frequency + v * 2 + (seed >>> 16) / 256,
      );
      const rock = clouds(36 * u + v * 17, 43 * y + n * 6);
      const ridge = Math.abs(0.5 - n * 0.65 - rock * 0.35);
      const k = (j * columns + i) * 4;
      let value = 0.12 + n * 0.8 + rock * 0.66,
        cloud = Math.max(0, rock - 0.66) * 240;
      if (giant) {
        const dx = i / columns - storm;
        const d = (dx - Math.round(dx)) ** 2 * 120 + (y - latitude) ** 2 * 74;
        const a = y * bands + n * 5 + rock * 2 + 5 / (1 + d * 5);
        value =
          0.72 + 0.24 * Math.sin(a) + 0.09 * Math.sin(a * 3.2) + 0.28 * rock;
        cloud += Math.max(0, 0.52 - d) * 95;
      } else if (kind === 0) {
        value *= 0.55;
        const heat = Math.max(0, 1 - ridge * 39);
        pixels[k] = red * value + heat * 250;
        pixels[k + 1] = green * value + heat * 120;
        pixels[k + 2] = blue * value + heat * 22;
        pixels[k + 3] = heat * 255;
        continue;
      } else if (kind === 3 || kind === 8) {
        const water = n < (kind === 3 ? 0.57 : 0.47);
        const ice = Math.max(0, Math.abs(y) + rock * 0.25 - 0.91) * 980;
        const mist = Math.max(0, rock + n * 0.23 - 0.67) * 650 + ice;
        pixels[k] = (water ? 18 : 120) * value + mist;
        pixels[k + 1] = (water ? 86 : 151) * value + mist;
        pixels[k + 2] = (water ? 153 : 85) * value + mist;
        continue;
      } else if (kind === 5) value += 0.12 - Math.max(0, 1 - ridge * 70) * 0.48;
      else if (kind === 2) value += 0.08 * Math.sin(160 * n + rock * 14);
      else value += 0.22 * (rock - 0.5);
      pixels[k] = red * value + cloud;
      pixels[k + 1] = green * value + cloud;
      pixels[k + 2] = blue * value + cloud;
    }
  }
  return { size, columns, pixels };
}

// All worlds at the same resolution share this projection. Keep only the
// preview and the most recent detail size, including across window resizes.
function projection(size: number, columns: number) {
  const longitude = new Uint16Array(size * size);
  const light = new Uint16Array(size * size),
    rim = new Uint8ClampedArray(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (2 * i) / size - 1,
        y = (2 * j) / size - 1,
        z2 = 1 - x * x - y * y;
      if (z2 < 0) continue;
      const z = Math.sqrt(z2),
        k = j * size + i;
      longitude[k] = Math.round((1 + Math.atan2(x, z) / tau) * columns);
      const sun = Math.max(0, z * 0.28 - x * 0.86 - y * 0.43);
      light[k] = Math.round(255 * (0.035 + sun ** 0.7));
      rim[k] = (1 - z) ** 3 * (0.12 + sun) * 215;
    }
  }
  return { size, longitude, light, rim };
}
const projections: ReturnType<typeof projection>[] = [];
function canvasSphere({ size, columns, pixels }: Surface) {
  const slot = size <= 128 ? 0 : 1;
  if (projections[slot]?.size !== size)
    projections[slot] = projection(size, columns);
  const { longitude, light, rim } = projections[slot]!;
  const ctx = layer(size),
    image = ctx.createImageData(size, size);
  let last = NaN;
  return (phase: number) => {
    const shift = Math.round((phase * columns) / tau);
    if (last === shift) return ctx.canvas;
    last = shift;
    const dst = image.data;
    for (let j = 0, k = 0; j < size; j++)
      for (let i = 0; i < size; i++, k++) {
        if (!light[k]) continue;
        const p = (j * columns + ((longitude[k]! + shift) & (columns - 1))) * 4;
        const l = Math.max(light[k]!, pixels[p + 3]!) / 255,
          edge = rim[k]!;
        dst[k * 4] = pixels[p]! * l + edge * 0.64 + 3;
        dst[k * 4 + 1] = pixels[p + 1]! * l + edge * 0.87 + 6;
        dst[k * 4 + 2] = pixels[p + 2]! * l + edge + 9;
        dst[k * 4 + 3] = 255;
      }
    ctx.putImageData(image, 0, 0);
    return ctx.canvas;
  };
}

// A small fully shaded sphere is ready on the first frame. Only the active
// scene advances its detail pass. Abandoned iterators own no timers or tasks.
export function world(kind: number, color: string, seed: number, size: number) {
  const preview = terrainMap(kind, color, seed, 128).next();
  if (!preview.done) throw new Error("Incomplete world preview");
  const detail = terrainMap(kind, color, seed, size);
  let fallback: ReturnType<typeof canvasSphere> | undefined;
  return {
    surface: preview.value,
    texture(phase: number) {
      fallback ??= canvasSphere(this.surface);
      return fallback(phase);
    },
    ready: false,
    refine() {
      if (this.ready) return;
      const step = detail.next();
      if (step.done) {
        fallback = undefined;
        this.surface = step.value;
        this.ready = true;
      }
    },
  };
}
