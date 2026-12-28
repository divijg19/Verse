import { flare, glow, random } from "./galaxy";

const tau = Math.PI * 2;
type Context = CanvasRenderingContext2D;

// Ionised gas follows a narrow straight jet. Heavier dust fans out on
// curved trajectories. Reuse the same jet on both sides of a pulsar.
export function plume(seed: number, pulsar: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!,
    rng = random(seed);
  ctx.translate(0, 256);
  ctx.globalCompositeOperation = "lighter";
  const bend = 92 + rng() * 74;
  const jet = ctx.createLinearGradient(0, 0, 760, 0);
  jet.addColorStop(0, "#cbffff");
  jet.addColorStop(0.3, "#529aff");
  jet.addColorStop(1, "#2758ff00");
  const dust = ctx.createLinearGradient(0, 0, 660, 0);
  dust.addColorStop(0, "#fcffd4");
  dust.addColorStop(0.3, "#dfaf79");
  dust.addColorStop(1, "#ff8d6000");
  for (let i = 0; i < 480; i++) {
    const diffuse = !pulsar && i % 3 !== 0;
    const spread = rng() + rng() + rng() - 1.5;
    const end = diffuse ? bend + spread * 108 : spread * (pulsar ? 85 : 38);
    ctx.lineWidth = 0.5 + 7 * rng() ** 3;
    ctx.globalAlpha = 0.008 + 0.065 * rng() ** 4;
    ctx.strokeStyle = diffuse ? dust : jet;
    ctx.beginPath();
    ctx.moveTo(0, spread * 16);
    ctx.quadraticCurveTo(310, spread * 27, 768, end);
    ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    const t = rng();
    ctx.fillStyle = pulsar ? "#b3dfff" : "#fff1ce";
    ctx.globalAlpha = rng() * (1 - t) ** 2;
    ctx.fillRect(
      730 * t,
      (pulsar ? 0 : bend * t * t) + (rng() + rng() - 1) * (18 + 110 * t),
      1.5,
      1.5,
    );
  }
  return canvas;
}

// Draw irregular knots rather than concentric, uniformly populated shells.
export function* nebula(seed: number, type: string) {
  const cluster = type === "Star cluster";
  const ring = type === "Planetary nebula" || type === "Supernova remnant";
  const dark = type === "Dark nebula";
  const tones =
    type === "Reflection nebula"
      ? ["#70bfff0f", "#5977ea18"]
      : type === "Stellar nursery"
        ? ["#ffbb7911", "#db3d7f18"]
        : type === "Supernova remnant"
          ? ["#ff633912", "#8fefff12"]
          : ["#49bedf0b", "#e3425c15"];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 960;
  const ctx = canvas.getContext("2d")!,
    rng = random(seed);
  const lobes = type === "Stellar nursery" ? 5 : dark ? 3 : 2 + (seed % 3);
  const offset = rng() * tau;
  const twist = 0.12 + 0.27 * rng();
  ctx.translate(480, 480);
  ctx.globalCompositeOperation = "lighter";
  const aspect = cluster ? 0.68 + rng() * 0.32 : 1;
  for (let i = 0; i < (cluster ? 15000 : 9000); i++) {
    if (!cluster && i > 0 && i <= 1700 && i % 200 === 0) yield canvas;
    const a = rng() * tau;
    const lobe =
      0.51 +
      (0.16 + 0.1 * Math.sin(offset)) * Math.cos(lobes * a) +
      0.087 * Math.sin(7 * a + offset) +
      0.025 * Math.sin(24 * a);
    const r =
      420 *
      (cluster
        ? rng() ** 2
        : ring
          ? 0.64 +
            0.18 * rng() +
            0.07 * Math.sin(7 * a + offset) +
            0.04 * Math.sin(17 * a + offset)
          : lobe * (0.62 + 0.58 * rng()));
    const angle = a + (twist * r) / 260;
    const x = Math.cos(angle) * r,
      y = Math.sin(angle) * r * aspect;
    if (!cluster && i < 1700) {
      ctx.globalAlpha = Math.min(1, r / 164);
      glow(ctx, x, y, 5 + 49 * rng(), tones[i % 3 ? 0 : 1]!);
    } else {
      ctx.fillStyle = i % 3 ? "#9fcaff" : "#ffd29a";
      ctx.globalAlpha = cluster ? rng() * 0.8 : 0.12;
      const s = 0.4 + rng() ** 6 * 1.7;
      ctx.fillRect(x, y, s, s);
    }
  }
  ctx.globalAlpha = 1;
  // Layer narrow, turbulent emission fronts through the diffuse gas.
  if (!cluster) {
    const warm = type === "Stellar nursery" || type === "Supernova remnant";
    for (let i = 0; i < 76; i++) {
      if (i % 16 === 0) yield canvas;
      const a = offset + rng() * tau;
      const width = 0.15 + rng() * 0.9;
      const base = ring
        ? 0.72
        : 0.5 + (0.16 + 0.1 * Math.sin(offset)) * Math.cos(lobes * a);
      const depth = rng() - 0.5;
      ctx.strokeStyle =
        i % 3 ? (warm ? "#ff9862" : "#73c9ff") : dark ? "#b2bdff" : "#f98abc";
      ctx.globalAlpha = 0.05 + rng() * 0.18;
      ctx.lineWidth = 0.45 + rng() * 1.25;
      ctx.beginPath();
      for (let j = 0; j <= 64; j++) {
        const t = a + width * (j / 64 - 0.5);
        const r =
          420 *
            (base +
              0.18 * depth +
              0.07 * Math.sin(7 * t + offset) +
              0.035 * Math.sin(17 * t + offset)) +
          rng() * 5;
        const theta = t + (twist * r) / 260;
        ctx.lineTo(r * Math.cos(theta), r * Math.sin(theta));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (type === "Stellar nursery") {
    for (let i = 0; i < 14; i++) {
      const angle = offset + tau * rng(),
        r = 80 + rng() * 185;
      flare(
        ctx,
        r * Math.cos(angle),
        r * Math.sin(angle),
        1 + 2.4 * rng(),
        "#ffce97",
      );
    }
  }
  glow(ctx, 0, 0, 100, cluster ? "#ffc074ce" : "#70aeff80");
  if (dark) {
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 400; i++) {
      if (i % 100 === 0) yield canvas;
      const x = (rng() - 0.5) * 630;
      glow(
        ctx,
        x,
        Math.sin(x * 0.027) * 26 + 55 * rng(),
        rng() * 94,
        "#01020ad6",
      );
    }
  } else flare(ctx, 0, 0, 5, "#cfeaff");
  return canvas;
}

export function sun(ctx: Context, r: number, color: string, phase: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, 0, 0, r * 6, color + "30");
  glow(ctx, 0, 0, r * 2.4, color + "aa");
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.75, "#fff3db");
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, tau);
  ctx.fill();
  ctx.rotate(phase);
  const rng = random(42);
  for (let i = 0; i < 200; i++) {
    ctx.rotate(tau / 200);
    ctx.fillStyle = color + "4a";
    ctx.fillRect(r * 0.96, -0.4, r * (0.1 + rng() ** 5 * 0.75), 0.9);
  }
  ctx.restore();
}

// Separate the two disk faces so changing inclination leaves the shadow round.
export function singularity(seed: number, r = 128) {
  function surface(height: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 8 * r;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.translate(4 * r, height / 2);
    return ctx;
  }
  const rear = surface(2 * r),
    front = surface(2 * r),
    lens = surface(4 * r);
  let ctx = rear;
  lens.globalCompositeOperation = "lighter";
  ctx.globalCompositeOperation = "lighter";
  const rng = random(seed);
  const hot = seed % 3 === 0 ? "#d1efff" : "#ffe4b6";
  const cool =
    seed % 3 === 0 ? "#558fff" : seed % 3 === 1 ? "#ff791c" : "#ff567a";
  for (let i = 0; i < 380; i++) {
    const d = rng(),
      orbit = r * (1.05 + d * 2.6);
    const light = (1 - d) ** 3;
    ctx.strokeStyle = d < 0.12 ? hot : cool;
    ctx.lineWidth = 0.4 + rng() * r * 0.008;
    ctx.globalAlpha = light * 0.17;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbit, orbit * 0.12, 0, Math.PI, tau);
    ctx.stroke();
    lens.lineWidth = ctx.lineWidth;
    lens.strokeStyle = ctx.strokeStyle;
    lens.globalAlpha = ctx.globalAlpha;
    lens.beginPath();
    lens.ellipse(
      0,
      0,
      r * (1.03 + d * 0.76),
      r * (1.02 + d * 0.62),
      0,
      Math.PI,
      tau,
    );
    lens.stroke();
  }
  ctx = lens;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.strokeStyle = "#ffca8a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, tau);
  ctx.fill();
  ctx.stroke();
  ctx = front;
  ctx.globalCompositeOperation = "lighter";
  const lights: {
    orbit: number;
    offset: number;
    speed: number;
    alpha: number;
  }[] = [];
  for (let i = 0; i < 360; i++) {
    const d = rng(),
      orbit = r * (1.05 + d * 2.6);
    ctx.strokeStyle = d < 0.15 ? hot : cool;
    ctx.globalAlpha = (1 - d) ** 2 * 0.19;
    ctx.lineWidth = 0.4 + rng() * r * 0.012;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbit, orbit * 0.12, 0, 0, Math.PI);
    ctx.stroke();
    lights.push({
      orbit,
      offset: rng() * Math.PI,
      speed: 1 / (0.15 + d),
      alpha: ctx.globalAlpha,
    });
  }
  const spark = document.createElement("canvas");
  spark.width = spark.height = 48;
  glow(spark.getContext("2d")!, 24, 24, 24, cool);
  return (out: Context, radius: number, phase: number, tilt: number) => {
    out.save();
    out.rotate(-0.24 + tilt * 0.3 + ((seed % 17) - 6) * 0.045);
    out.scale(radius / r, radius / r);
    glow(out, 0, 0, r * 3.8, "#ff762060");
    const slope = 1 + 0.375 * Math.sin(tilt);
    out.globalCompositeOperation = "lighter";
    out.drawImage(rear.canvas, -4 * r, -r * slope, 8 * r, 2 * r * slope);
    out.globalCompositeOperation = "source-over";
    out.drawImage(lens.canvas, -4 * r, -2 * r);
    out.globalCompositeOperation = "lighter";
    out.drawImage(front.canvas, -4 * r, -r * slope, 8 * r, 2 * r * slope);
    const size = r * 0.15;
    for (const { orbit, offset, speed, alpha } of lights) {
      const a = (offset + phase * speed) % Math.PI;
      out.globalAlpha = alpha;
      out.drawImage(
        spark,
        orbit * Math.cos(a) - size,
        orbit * 0.12 * slope * Math.sin(a) - size,
        2 * size,
        2 * size,
      );
    }
    out.restore();
  };
}

// Bake one face of the ring system. Mirror it behind the planet and scale
// both halves with the orbit inclination, without restroking every band.
export function ringTexture(color: string, seed: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const rng = random(seed);
  const gap = 42 + Math.floor(rng() * 75);
  const inner = 1.15 + rng() * 0.13;
  const fade = 135 + rng() * 52;
  ctx.translate(512, 0);
  for (let j = 0; j < 210; j++) {
    if (Math.abs(j - gap) < 6 || j === 115 || j === 129) continue;
    const orbit = inner + ((1.99 - inner) * j) / 210;
    ctx.strokeStyle = j % 3 ? color : "#fff1db";
    ctx.globalAlpha = (0.14 + rng() * 0.65) * (j < fade ? 1 : 0.35);
    ctx.lineWidth = 1.02;
    ctx.beginPath();
    ctx.ellipse(0, 0, 256 * orbit, 96 * orbit, 0, 0, Math.PI);
    ctx.stroke();
  }
  return canvas;
}

export function globe(
  ctx: Context,
  texture: HTMLCanvasElement,
  r: number,
  rings: HTMLCanvasElement | undefined,
  color: string,
  phase: number,
  tilt: number,
  moons: number,
  seed: number,
) {
  ctx.save();
  ctx.rotate(-0.26 + tilt * 0.35 + ((seed % 31) - 15) * 0.018);
  glow(ctx, 0, 0, r * 1.33, color + "99");
  const slope = 0.12 + 0.21 * Math.abs(Math.sin(0.56 + tilt));
  if (rings) {
    ctx.save();
    ctx.scale(1, -1);
    ctx.drawImage(rings, -2 * r, 0, 4 * r, 2 * r * slope);
    ctx.restore();
  }
  ctx.drawImage(texture, -r, -r, r * 2, r * 2);
  ctx.save();
  ctx.shadowBlur = 12;
  ctx.shadowColor = color;
  ctx.strokeStyle = "#f1fbffab";
  ctx.lineWidth = r * 0.007;
  ctx.beginPath();
  ctx.arc(0, 0, r, 2.57, 5);
  ctx.stroke();
  ctx.restore();
  if (rings) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.clip();
    ctx.strokeStyle = "#01030b55";
    ctx.lineWidth = r * 0.085;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.17, r * 1.56, r * 1.56 * slope, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    ctx.drawImage(rings, -2 * r, 0, 4 * r, 2 * r * slope);
  }
  for (let i = 0; i < moons; i++) {
    const a = phase / (1 + i * 0.6) + i * 2.4 + (seed % 628) * 0.01;
    const radius = r * (0.043 + ((seed >>> (i * 6)) & 63) * 0.0008);
    const x = Math.cos(a) * r * (1.32 + i * 0.23),
      y = Math.sin(a) * r * (0.53 + i * 0.23);
    if (y > 0 || Math.abs(x) > 1.08 * r) {
      const g = ctx.createRadialGradient(
        x - radius * 0.5,
        y - radius * 0.375,
        0,
        x,
        y,
        radius,
      );
      g.addColorStop(0, "#fff4d7");
      g.addColorStop(1, "#080a18");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, tau);
      ctx.fill();
    }
  }
  ctx.restore();
}
