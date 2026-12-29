import { clamp, fullscreen, gestures } from "./celestial";
import { filaments, flare, glow, random, sky, spiral, world } from "./galaxy";
import {
  flight,
  progressAt,
  type Flight,
  type Scene,
  type Level,
  type Point,
} from "./cosmos-navigation";
import { surfaces, resolution } from "./cosmos-renderer";
import {
  globe,
  nebula,
  plume,
  ringTexture,
  singularity,
  sun,
} from "./phenomena";
import { stardust } from "./stardust";
import { planetGPU } from "./planet-gpu";
import {
  galaxyAt,
  identity,
  planet,
  regionAt,
  starMap,
  workGroups,
  type Galaxy,
} from "./universe";

const tau = Math.PI * 2;
const initial: Scene = {
  level: "opening",
  region: regionAt(galaxyAt(0, 0, 0), 0),
  system: 0,
  index: 0,
  turn: 0,
  tilt: 0,
  zoom: 1,
  time: 0,
};
const root = document.querySelector("main")!;
const canvas = document.querySelector<HTMLCanvasElement>("#space")!;
const dust = document.querySelector<HTMLCanvasElement>("#dust")!;
const title = document.querySelector("h1")!;
const button = (id: string) =>
  document.querySelector<HTMLButtonElement>("#" + id)!;
const explore = button("explore"),
  back = button("back"),
  motion = button("motion"),
  expand = button("expand");
const guide = document.querySelector<HTMLDialogElement>("#guide")!;
const collection = document.querySelector<HTMLDialogElement>("#collection");
const objects = document.querySelector<HTMLElement>("#objects")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const works = [
  ...document.querySelectorAll<HTMLButtonElement>(".catalog button"),
].map((link, i) => {
  link.dataset.index = String(i);
  const object = identity(link.dataset.work!);
  link.dataset.object = object.type;
  return { link, ...object };
});
const byGalaxy = new Map<string, number[]>();
works.forEach((work, i) => {
  const key = work.address;
  if (!byGalaxy.has(key)) byGalaxy.set(key, []);
  byGalaxy.get(key)!.push(i);
});
function workRegion(index: number) {
  const { col, row, slot } = works[index]!;
  return regionAt(galaxyAt(col, row, slot), 0);
}
const grouped = new WeakMap<Scene, number[][]>();
function published(s: Scene) {
  if (s.region.number !== 0) return [];
  let groups = grouped.get(s);
  if (!groups) {
    groups = workGroups(
      byGalaxy.get(s.region.galaxy.address) ?? [],
      works,
      s.located,
    );
    grouped.set(s, groups);
  }
  return groups;
}
function systemName(s: Scene, i: number) {
  return `${s.region.galaxy.name} ${s.region.number + 1}${"ABCDE"[i]}`;
}
function worldName(s: Scene, i: number) {
  return `${systemName(s, s.system)} ${"bcdefg"[i]}`;
}

async function start(ctx: CanvasRenderingContext2D) {
  let w = 0,
    h = 0,
    unit = 0,
    background: HTMLCanvasElement;
  let disk = await spiral(160);
  let web = await filaments(160);
  const elliptical = document.createElement("canvas");
  elliptical.width = elliptical.height = 768;
  const halo = elliptical.getContext("2d")!;
  halo.globalCompositeOperation = "lighter";
  for (const r of [384, 270, 161, 90, 48, 24])
    glow(halo, 384, 384, r, "#ffe0aa48");
  const scatter = random(36);
  for (let i = 0; i < 16000; i++) {
    const a = scatter() * tau,
      r = scatter() ** 1.6 * 372;
    halo.fillStyle = i % 4 ? "#ffcb7b50" : "#accaff60";
    halo.fillRect(384 + r * Math.cos(a), 384 + r * Math.sin(a), 1, 1);
  }
  // Distant objects cover only a few pixels. Keep the large textures for
  // nearby galaxies and their interiors.
  function thumbnail(source: HTMLCanvasElement) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(source, 0, 0, 64, 64);
    return c;
  }
  const faintSpiral = thumbnail(disk),
    faintHalo = thumbnail(elliptical);
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 256;
  const shadowCtx = shadow.getContext("2d")!;
  shadowCtx.translate(128, 128);
  singularity(397, 32)(shadowCtx, 32, 0, 0);
  const holes = new WeakMap<Scene, ReturnType<typeof singularity>>();
  const forming = new WeakMap<Scene, ReturnType<typeof nebula>>();
  let gpu: ReturnType<typeof stardust>;
  let volume: Galaxy | undefined;
  const textures = new WeakMap<
    Scene,
    { texture: ReturnType<typeof world>; rings?: HTMLCanvasElement }
  >();
  let planets: Awaited<ReturnType<typeof planetGPU>>,
    attempted = false,
    disposed = false;
  function loadPlanets() {
    if (attempted) return;
    attempted = true;
    void planetGPU(() => {
      planets = undefined;
      request();
    })
      .then((renderer) => {
        if (disposed) renderer?.dispose();
        else if (renderer) {
          planets = renderer;
          request();
        }
      })
      .catch(() => {
        /* Adapter requests may be refused. Keep Canvas active. */
      });
  }
  const clouds = new WeakMap<Scene, HTMLCanvasElement>();
  let paused = reduced.matches,
    frame = 0,
    last = 0,
    activeUntil = 0;
  const adaptive = resolution();
  let slowPlanetFrames = 0;
  let scene = { ...initial },
    velocity = 0;
  const history: { scene: Scene; target: number; point: Point }[] = [];
  let targets: HTMLButtonElement[] = [],
    locations: Point[] = [];
  let travel: Flight | undefined;
  const release = fullscreen(root, expand);
  function request() {
    if (
      !disposed &&
      !frame &&
      !document.hidden &&
      !guide.open &&
      !collection?.open
    )
      frame = requestAnimationFrame(draw);
  }
  function initGPU() {
    if (scene.level === "galaxy") volume = scene.region.galaxy;
    if (!volume) return;
    gpu ??= stardust(dust, unit < 600 ? 12000 : 26000);
    gpu?.populate(volume);
    root.dataset.graphics = gpu ? "webgl2" : "canvas";
    dust.hidden = !gpu;
    request();
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    unit = Math.min(w, h);
    if (!w || !h) return;
    const { width, height, bytes } = surfaces(
      w,
      h,
      devicePixelRatio,
      adaptive.quality,
    );
    if (!background || canvas.width !== width || canvas.height !== height) {
      canvas.width = dust.width = width;
      canvas.height = dust.height = height;
      background = sky(width, height);
      canvas.dataset.surfaceBytes = String(bytes);
    }
    // A context restore resets the transform even at unchanged dimensions.
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    request();
  }
  function show(i: number, x: number, y: number) {
    const target = targets[i];
    if (!target) return;
    locations[i] = { x, y };
    place(target, x, y);
  }
  function place(el: HTMLButtonElement, x: number, y: number) {
    const left = `${Math.round(x)}px`,
      top = `${Math.round(y)}px`;
    if (el.style.left !== left) el.style.left = left;
    if (el.style.top !== top) el.style.top = top;
    el.toggleAttribute("data-above", y > h * 0.64);
  }
  function diskAt(
    x: number,
    y: number,
    r: number,
    turn: number,
    pitch: number,
    roll: number,
    alpha: number,
    source = disk,
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(roll);
    ctx.scale(1, Math.cos(pitch));
    ctx.rotate(turn);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= alpha;
    ctx.drawImage(source, -r, -r, 2 * r, 2 * r);
    ctx.restore();
  }
  function renderGalaxy(s: Scene, opacity = 1) {
    ctx.save();
    ctx.globalAlpha = opacity;
    // Look across the arms from within the galaxy. Keep the nucleus outside
    // the central sight line, leaving the nearby stellar population legible.
    const cx = w / 2,
      cy = h / 2;
    const r = Math.max(w, h) * 2.6 * s.zoom;
    const { galaxy, systems, sights } = s.region;
    const roll = (h > w ? -0.48 : 0.12) + galaxy.roll + s.region.number * 0.71;
    const pitch = clamp(1.17 + s.tilt * 0.35, 0.6, 1.48);
    const turn = s.turn + s.time * 0.012 + (s.region.seed % 628) * 0.01;
    const reach = Math.max(w, h) * 0.74;
    const nucleusX =
        w * 0.5 + reach * Math.cos(roll) + unit * 0.11 * Math.sin(turn),
      nucleusY = h * 0.5 + reach * Math.sin(roll) + s.tilt * unit * 0.2;
    diskAt(
      nucleusX,
      nucleusY,
      r,
      turn,
      pitch,
      roll,
      0.49,
      galaxy.shape === "Elliptical" ? elliptical : disk,
    );
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(
      ctx,
      cx + Math.cos(roll) * unit * 0.38,
      cy + Math.sin(roll) * unit * 0.38,
      unit * 0.92,
      galaxy.accent + "38",
    );
    ctx.globalAlpha *= 0.63;
    ctx.drawImage(
      web,
      -w * 0.25 + unit * 0.1 * Math.sin(turn),
      -h * 0.25 + unit * 0.12 * s.tilt,
      w * 1.5,
      h * 1.5,
    );
    ctx.restore();
    const matrix = ctx.getTransform();
    const scale = (Math.hypot(matrix.a, matrix.b) * w) / canvas.width;
    gpu?.draw(
      w,
      h,
      nucleusX * scale + (matrix.e * w) / canvas.width,
      nucleusY * scale + (matrix.f * h) / canvas.height,
      r * scale,
      pitch,
      turn,
      roll,
      2.8 * s.zoom * scale,
      0.62,
      s.time,
    );
    const rx = Math.min(w * 0.343, h * 0.61) * clamp(s.zoom, 0.77, 1.12);
    const ry = Math.min(h * 0.247, w * 0.46) * clamp(s.zoom, 0.8, 1.12);
    // The constellation of destinations remains legible even edge-on.
    function orbit(angle: number, distance: number) {
      const a = angle + turn;
      return {
        x: cx + rx * Math.cos(a) * distance,
        y:
          cy +
          ry *
            (Math.sin(a) * (0.78 + 0.35 * Math.cos(pitch)) -
              0.15 * Math.cos(a)) *
            distance,
      };
    }
    const count = systems.length + sights.length;
    for (let i = 0; i < count; i++) {
      const p = orbit(
        (tau * i) / count,
        0.88 + 0.09 * Math.sin(i * 3.7 + s.region.seed),
      );
      if (s === scene) show(i, p.x, p.y);
      const sight = sights[i - systems.length];
      if (sight === "Black hole") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(s.tilt * 0.3);
        ctx.drawImage(shadow, -36, -36, 72, 72);
        ctx.restore();
      } else {
        if (sight) glow(ctx, p.x, p.y, 30, i % 2 ? "#7eeeff88" : "#ffaa8077");
        flare(ctx, p.x, p.y, sight ? 1.9 : 3.1, systems[i]?.color ?? "#aadfff");
        if (systems[i]?.binary) flare(ctx, p.x + 7, p.y - 5, 1.8, "#ffe5b2");
      }
    }
    published(s).forEach((group, j) => {
      const i = group[0]!;
      const work = works[i]!;
      const p = orbit(work.angle, work.radius);
      if (s === scene) {
        // Offset crowded hit areas only; retain the object's actual orbit.
        let marker = p;
        for (
          let k = 1;
          k <= 48 &&
          locations.some(
            (q, n) =>
              n < count + j &&
              (q.x - marker.x) ** 2 + (q.y - marker.y) ** 2 < 32 ** 2,
          );
          k++
        ) {
          const a = k * 2.4,
            d = 14 * Math.sqrt(k);
          marker = {
            x: clamp(p.x + d * Math.cos(a), 25, w - 25),
            y: clamp(p.y + d * Math.sin(a), 55, h - 65),
          };
        }
        if (marker !== p) {
          ctx.strokeStyle = "#ffdf974d";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(marker.x, marker.y);
          ctx.stroke();
          glow(ctx, marker.x, marker.y, 6, "#ffda81");
        }
        show(count + j, marker.x, marker.y);
      }
      if (group.length > 1) {
        glow(ctx, p.x, p.y, 24, "#ffda8177");
        for (let n = 0; n < Math.min(group.length, 8); n++)
          flare(
            ctx,
            p.x + Math.cos(n * 2.4) * n,
            p.y + Math.sin(n * 2.4) * n,
            1.4,
            "#fff1cc",
          );
      } else if (work.type === "Spiral galaxy")
        diskAt(p.x, p.y, 21, work.phase, 0.8, -0.52, 1, faintSpiral);
      else if (work.type === "Black hole")
        ctx.drawImage(shadow, p.x - 18, p.y - 18, 36, 36);
      else {
        glow(ctx, p.x, p.y, 14, work.color + "62");
        flare(ctx, p.x, p.y, 1.55, work.color);
        if (work.type === "Binary") flare(ctx, p.x + 5, p.y - 4, 1, "#fff1cc");
      }
    });
    ctx.restore();
  }
  // Positions are fixed in space. The title view, deep field and approach
  // share a single forward axis; closer objects cross the frame faster.
  const neighbourhood = starMap();
  const fieldButtons = new Map<string, HTMLButtonElement>();
  const visible = new Set<string>();
  let restoreGalaxy: string | undefined;
  const coordinates = document.querySelector("#level")!;
  const rng = random(185);
  const distant = Array.from({ length: 180 }, () => ({
    x: rng(),
    y: rng(),
    z: 0.35 + 4.8 * rng(),
    r: 0.003 + 0.042 * rng() ** 5,
    light: 0.19 + 0.75 * rng(),
  }));
  function fieldButton(g: Galaxy, x: number, y: number) {
    let el = fieldButtons.get(g.address);
    if (!el) {
      el = document.createElement("button");
      el.className = "target";
      el.dataset.address = g.address;
      el.dataset.shape = g.shape;
      el.toggleAttribute("data-published", byGalaxy.has(g.address));
      el.toggleAttribute("data-faint", !g.major);
      const label = document.createElement("span");
      label.textContent = g.name;
      label.dataset.shape = ` · ${g.shape}`;
      el.setAttribute("aria-label", `${g.name} · ${g.shape}`);
      el.append(label);
      const position = el.style;
      el.onclick = () =>
        enter("galaxy", 0, -1, g, {
          x: parseFloat(position.left),
          y: parseFloat(position.top),
        });
      objects.append(el);
      fieldButtons.set(g.address, el);
    }
    place(el, x, y);
  }
  function field(
    s: Scene,
    depth = s.level === "opening" ? -1.25 : 1,
    target?: Galaxy,
    flight = 0,
  ) {
    const x0 = s.turn + 0.008 * Math.sin(s.time * 0.024),
      y0 = s.tilt + 0.006 * Math.sin(s.time * 0.019);
    const dx = target ? target.x - x0 : 0,
      dy = target ? target.y - y0 : 0;
    const z = depth + flight * ((target?.z ?? 1) - depth - 0.065);
    const x = x0 + dx * (1 - (1 - flight) ** 2),
      y = y0 + dy * (1 - (1 - flight) ** 2);
    const zoom = s.zoom;
    const interactive = s === scene && s.level === "field" && !target;
    visible.clear();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const size = Math.max(w, h) * (1.32 + 0.11 * z);
    ctx.globalAlpha = 0.82;
    const left = (w - size) / 2 - x * w * 0.33,
      top = (h - size) / 2 - y * h * 0.33;
    for (let a = left - Math.ceil(left / size) * size; a < w; a += size)
      for (let b = top - Math.ceil(top / size) * size; b < h; b += size)
        ctx.drawImage(web, a, b, size, size);
    ctx.restore();
    for (const p of distant) {
      if (p.z - z < 0.09) continue;
      const u = p.x - (x * 0.48) / p.z,
        v = p.y - (y * 0.48) / p.z;
      const scale = (Math.sqrt(zoom) * p.z) / (p.z - z);
      const px = w * (0.5 + (u - Math.round(u)) * scale),
        py = h * (0.5 + (v - Math.round(v)) * scale);
      if (px < 0 || px > w || py < 0 || py > h) continue;
      ctx.globalAlpha = p.light;
      const radius = clamp(unit * p.r * 0.045 * scale, 0.45, 2.3);
      if (radius > 1.25)
        flare(ctx, px, py, radius, p.light > 0.7 ? "#ffe4bd" : "#bbdbff");
      else {
        ctx.fillStyle = "#d2deff";
        ctx.fillRect(px, py, radius, radius);
      }
    }
    ctx.globalAlpha = 1;
    for (const g of neighbourhood(x, y)) {
      if (g.z - z < 0.06) continue;
      const k = (zoom * (g.z - 1)) / (g.z - z);
      const px = w * (0.5 + (g.x - x) * k),
        py = h * (0.5 + (g.y - y) * k),
        r = unit * g.r * k;
      if (px < -r || px > w + r || py < -r || py > h + r) continue;
      const a = g.seed * 0.001 + s.time * 0.006;
      const sphere = g.shape === "Elliptical" || g.shape === "Lenticular";
      const texture = sphere
        ? r < 32
          ? faintHalo
          : elliptical
        : r < 32
          ? faintSpiral
          : disk;
      const alpha = clamp(0.76 + z * 0.2, 0.44, 1) * (g.major ? 1 : 0.82);
      if (r > 18) glow(ctx, px, py, r * 0.95, g.accent + "30");
      if (g.shape === "Irregular" || g.shape === "Dwarf") {
        for (let j = 0; j < 7; j++) {
          const angle = a + j * 2.4;
          diskAt(
            px + r * Math.sin(angle) * 0.37,
            py + r * Math.cos(angle * 2) * 0.24,
            r * (0.28 + 0.04 * j),
            angle,
            0.65,
            g.roll,
            alpha * 0.63,
            j % 3 ? texture : faintHalo,
          );
        }
      } else diskAt(px, py, r, a, g.pitch, g.roll, alpha, texture);
      if (g.shape === "Interacting")
        diskAt(
          px + r * 0.33,
          py - r * 0.14,
          r * 0.46,
          0.3,
          1,
          -0.52,
          alpha,
          texture,
        );
      if (g.shape === "Barred spiral" || g.shape === "Lenticular")
        diskAt(px, py, r * 0.68, 0, 1.37, g.roll, alpha * 0.85, faintHalo);
      if (interactive && px >= 0 && px < w && py >= 0 && py < h) {
        visible.add(g.address);
        fieldButton(g, px, py);
      }
    }
    if (interactive) {
      const sector = `${Math.round(s.turn)}  /  ${Math.round(s.tilt)}`;
      if (coordinates.textContent !== sector) coordinates.textContent = sector;
      for (const [key, el] of fieldButtons)
        if (!visible.has(key)) {
          el.remove();
          fieldButtons.delete(key);
        }
      if (restoreGalaxy && !objects.inert) {
        fieldButtons.get(restoreGalaxy)?.focus({ preventScroll: true });
        restoreGalaxy = undefined;
      }
    }
  }
  function system(s: Scene) {
    const cx = w / 2,
      cy = h * 0.52,
      spin = s.turn + s.time * 0.081;
    const star = s.region.systems[s.system]!;
    const { color, worlds } = star;
    const radius = unit * star.radius * Math.sqrt(s.zoom);
    const pitch = clamp(0.72 + s.tilt, -1.38, 1.38);
    const planets = worlds.map((body, i) => {
      const d = 0.49 + (0.51 * (i + 1)) / worlds.length;
      const angle =
        s.turn +
        (s.time * 0.044) / d ** 1.5 +
        (i * tau) / worlds.length +
        star.phase;
      const rx = Math.min(w * 0.355, h * 0.56) * d * clamp(s.zoom, 0.86, 1.09);
      const ry =
        Math.min(h * 0.29, w * 0.46) *
        d *
        Math.cos(pitch) *
        clamp(s.zoom, 0.86, 1.09);
      const z = Math.sin(angle) * Math.sin(pitch);
      const x = cx + Math.cos(angle) * rx,
        y = cy + Math.sin(angle) * ry;
      ctx.strokeStyle = targets[i]?.matches(":hover,:focus-visible")
        ? "#f0d1a270"
        : "#cfdaff24";
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, tau);
      ctx.stroke();
      if (s === scene) show(i, x, y);
      return { body, x, y, z };
    });
    const belt = random(179);
    ctx.fillStyle = "#dcc8b98a";
    for (let i = 0; star.belt && i < 650; i++) {
      const a = belt() * tau + spin * 0.35,
        d = 0.64 + belt() * 0.071;
      ctx.fillRect(
        cx + Math.cos(a) * Math.min(w * 0.355, h * 0.56) * d,
        cy + Math.sin(a) * Math.min(h * 0.29, w * 0.46) * d * Math.cos(pitch),
        1,
        1,
      );
    }
    function drawPlanet({ body, x, y, z }: (typeof planets)[number]) {
      const { color } = body,
        r = body.size * (1 + z * 0.21);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(cy - y, cx - x));
      glow(ctx, 0, 0, r * 2.3, color + "75");
      const g = ctx.createRadialGradient(r * 0.77, 0, 0, r * 0.46, 0, r * 1.2);
      g.addColorStop(0, "white");
      g.addColorStop(0.41, color);
      g.addColorStop(1, "#030514");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, tau);
      ctx.fill();
      if (body.ringed) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.8, r * 0.24, -0.55, 0, tau);
        ctx.stroke();
      }
      ctx.restore();
    }
    planets.filter((p) => p.z < 0).forEach(drawPlanet);
    ctx.save();
    ctx.translate(cx, cy);
    if (star.binary) {
      ctx.rotate(spin);
      ctx.translate(-radius * 0.85, 0);
      sun(ctx, radius * 0.72, color, spin);
      ctx.translate(radius * 2, 0);
      sun(ctx, radius * 0.53, "#ff9955", -spin);
    } else sun(ctx, radius, color, spin);
    ctx.restore();
    planets.filter((p) => p.z >= 0).forEach(drawPlanet);
  }
  function closeup(s: Scene) {
    const work = s.level === "work" ? works[s.index] : undefined;
    const seed = work?.seed ?? s.region.seed + s.index;
    const spin = s.turn + s.time * 0.076 + (work?.phase ?? 0);
    const type = work?.type ?? s.region.sights[s.index];
    const star = s.region.systems[s.system]!;
    const size = unit * s.zoom;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.52);
    if (
      s.level === "world" ||
      type === "Ringed planet" ||
      type === "World" ||
      type === "Rogue planet"
    ) {
      const body =
        s.level === "world"
          ? star.worlds[s.index]!
          : (work?.body ?? planet(seed, 0.92));
      const { kind, color } = body;
      loadPlanets();
      const ringed =
        s.level === "world" ? body.ringed : type === "Ringed planet";
      if (!textures.has(s))
        textures.set(s, {
          texture: world(kind, color, body.seed, unit < 560 ? 320 : 512),
          rings: ringed ? ringTexture(color, body.seed) : undefined,
        });
      const { texture, rings } = textures.get(s)!;
      const r = size * (ringed ? 0.221 : 0.3);
      ctx.save();
      ctx.translate(-Math.cos(spin) * unit * 0.44, -unit * 0.15);
      if (s.level === "world" || type !== "Rogue planet")
        sun(ctx, unit * 0.023, work?.color ?? star.color, spin);
      ctx.restore();
      const accelerated =
        s === scene && texture.ready
          ? planets?.draw(texture.surface, spin)
          : undefined;
      if (s === scene) {
        const backend = accelerated ? "webgpu" : "canvas";
        if (canvas.dataset.planet !== backend) canvas.dataset.planet = backend;
      }
      globe(
        ctx,
        accelerated ?? texture.texture(spin),
        r,
        rings,
        color,
        spin * 2,
        s.tilt,
        body.moons,
        body.seed,
      );
      if (s === scene) {
        canvas.toggleAttribute("data-refining", !texture.ready);
        if (!texture.ready) {
          texture.refine();
          request();
        }
      }
    } else if (type === "Star" || type === "Binary") {
      const color = work!.color;
      if (type === "Binary") {
        ctx.rotate(spin);
        ctx.translate(-size * 0.11, 0);
        sun(ctx, size * 0.072, color, spin);
        ctx.translate(size * 0.24, 0);
        sun(ctx, size * 0.048, "#8cbaff", -spin);
      } else {
        sun(ctx, size * 0.122, color, spin);
        flare(ctx, 0, 0, size * 0.025, color);
      }
    } else if (type === "Spiral galaxy") {
      diskAt(0, 0, size * 0.81, spin, 0.68 + s.tilt * 0.5, -0.42, 1);
    } else if (type === "Pulsar" || type === "Comet") {
      ctx.rotate(spin + 0.4 + (seed % 628) * 0.01);
      const pulsar = type === "Pulsar";
      if (!clouds.has(s)) clouds.set(s, plume(seed, pulsar));
      ctx.translate(pulsar ? 0 : -size * 0.22, 0);
      ctx.globalCompositeOperation = "lighter";
      if (pulsar) ctx.globalAlpha = 0.8 + 0.2 * Math.cos(s.time * 2.2);
      for (let i = 0; i < (pulsar ? 2 : 1); i++) {
        ctx.rotate(pulsar ? Math.PI : 0);
        ctx.drawImage(
          clouds.get(s)!,
          0,
          -size * 0.24,
          size * 0.72,
          size * 0.48,
        );
      }
      glow(ctx, 0, 0, size * 0.105, "#64f3dfb8");
      flare(ctx, 0, 0, size * 0.013, "#9deeff");
      if (pulsar) sun(ctx, size * 0.053, "#57c4ff", spin);
    } else if (type === "Black hole") {
      if (!holes.has(s)) holes.set(s, singularity(seed));
      holes.get(s)!(ctx, size * 0.153, spin, s.tilt);
    } else {
      if (!clouds.has(s)) forming.set(s, nebula(seed, type!));
      const step = forming.get(s)?.next();
      if (step) {
        clouds.set(s, step.value);
        if (step.done) forming.delete(s);
        else request();
      }
      const cloud = clouds.get(s)!;
      const r = unit * 0.65 * s.zoom;
      ctx.rotate(-0.66 + spin * 0.45);
      ctx.scale(1, Math.cos(s.tilt));
      ctx.drawImage(cloud, -r, -r, 2 * r, 2 * r);
    }
    ctx.restore();
  }
  function drawScene(s: Scene) {
    if (s.level === "galaxy") renderGalaxy(s);
    else if (s.level === "field" || s.level === "opening") field(s);
    else {
      const { galaxy, seed } = s.region;
      const a = galaxy.roll + 0.12 * s.turn + (seed % 7);
      diskAt(
        w * (0.5 + 0.45 * Math.cos(a)),
        h * (0.5 + 0.39 * Math.sin(a)),
        unit * 0.27,
        s.turn * 0.36,
        galaxy.pitch,
        galaxy.roll,
        0.27,
        galaxy.shape === "Elliptical" ? elliptical : disk,
      );
      if (s.level === "system") system(s);
      else closeup(s);
    }
  }
  function draw(now: number) {
    frame = 0;
    if (!w || !h || document.hidden || guide.open || collection?.open) return;
    const dt = now - last;
    if (!paused || travel) {
      request();
      if (
        dt <
        (travel || now < activeUntil || Math.abs(velocity) > 0.00001 ? 15 : 31)
      )
        return;
      if (adaptive.sample(dt, !!travel)) resize();
      // A usable adapter may still stall during readback into the 2D scene.
      if (
        !travel &&
        canvas.dataset.planet === "webgpu" &&
        dt > 65 &&
        dt < 200
      ) {
        if (++slowPlanetFrames === 16) {
          planets?.dispose();
          planets = undefined;
        }
      } else slowPlanetFrames = 0;
    }
    last = now;
    if (!paused) {
      scene.time += Math.min(dt, 60) / 1000;
      scene.turn += velocity * Math.min(dt, 40);
      velocity *= Math.exp(-dt / 155);
    }
    const s = scene;
    const progress = travel ? progressAt(travel, now) : 1;
    const t = progress * progress * (3 - 2 * progress);
    const shift = Math.sin(s.turn + s.time * 0.011) * 16;
    const lift = clamp(s.tilt, -1.25, 1.25) * 12;
    ctx.drawImage(background, -24 + shift, -24 + lift, w + 48, h + 48);
    const galactic = s.level === "galaxy";
    dust.style.opacity = galactic ? "1" : "0";
    if (!travel || progress === 1) drawScene(s);
    else {
      const old = travel.previous;
      if (
        (old.level === "opening" && s.level === "field") ||
        (old.level === "field" &&
          (s.level === "opening" || s.level === "field"))
      ) {
        const mix = (a: number, b: number) => a + (b - a) * t;
        field(
          {
            ...s,
            turn: mix(old.turn, s.turn),
            tilt: mix(old.tilt, s.tilt),
            time: mix(old.time, s.time),
            zoom: mix(old.zoom, s.zoom),
          },
          old.level === "field" && s.level === "field"
            ? 1
            : s.level === "field"
              ? mix(-1.25, 1)
              : mix(1, -1.25),
        );
      } else if (
        (old.level === "field" && s.level === "galaxy") ||
        (old.level === "galaxy" && s.level === "field")
      ) {
        const inward = s.level === "galaxy";
        const galaxy = inward ? s : old,
          outer = inward ? old : s;
        const u = inward ? t : 1 - t;
        const blend = clamp((u - 0.72) / 0.28, 0, 1);
        field(outer, 1, galaxy.region.galaxy, u);
        dust.style.opacity = String(blend);
        if (blend > 0) {
          ctx.globalAlpha = blend;
          ctx.drawImage(background, -24 + shift, -24 + lift, w + 48, h + 48);
          ctx.globalAlpha = 1;
          renderGalaxy(galaxy, blend);
        }
      } else {
        // Fly through a live volume. The parent expands around the picked
        // object while its local coordinate system resolves around the camera.
        const outward = travel.out;
        const parent = outward ? s : old,
          child = outward ? old : s;
        const u = outward ? 1 - t : t;
        const dx = travel.from.x - w / 2,
          dy = travel.from.y - h / 2;
        const k = 1 + 8 * u * u;
        ctx.save();
        ctx.translate(w / 2 - dx * u * k, h / 2 - dy * u * k);
        ctx.scale(k, k);
        ctx.translate(-w / 2, -h / 2);
        // Skip the magnified parent once its contribution is below one colour step.
        if (1 - u * u > 1 / 255) drawScene(parent);
        ctx.restore();
        ctx.globalAlpha = u * u;
        ctx.drawImage(background, -24 + shift, -24 + lift, w + 48, h + 48);
        ctx.globalAlpha = 1;
        if (parent.level === "galaxy") dust.style.opacity = String(1 - u);
        if (u > 0) {
          const local = 0.018 + 0.982 * u * u;
          ctx.save();
          ctx.translate(w / 2 + dx * (1 - u), h / 2 + dy * (1 - u));
          ctx.scale(local, local);
          ctx.translate(-w / 2, -h / 2);
          drawScene(child);
          ctx.restore();
          if (child.level === "galaxy") dust.style.opacity = String(u);
        }
      }
    }
    if (travel && progress === 1) {
      const focus = travel.focus;
      travel = undefined;
      objects.removeAttribute("inert");
      if (focus !== undefined && s.level !== "field")
        (targets[focus] ?? (s.level === "opening" ? explore : back)).focus();
    }
  }
  function navigate(next: Scene, point: Point, out = false, focus?: number) {
    if (!paused && !reduced.matches) {
      travel = flight(
        scene,
        next,
        point,
        out,
        focus,
        travel,
        performance.now(),
      );
      objects.setAttribute("inert", "");
    }
    scene = next;
    slowPlanetFrames = 0;
    planets?.clear();
    delete canvas.dataset.planet;
    canvas.removeAttribute("data-refining");
    if (
      scene.level === "galaxy" &&
      scene.region.galaxy.design !== volume?.design
    )
      initGPU();
    velocity = 0;
    update();
    request();
  }
  function enter(
    level: Level,
    index = 0,
    target = index,
    galaxy?: Galaxy,
    point = locations[target] ?? { x: w / 2, y: h / 2 },
  ) {
    if (scene.level === "work" && level === "work") {
      visitWork(index);
      return;
    }
    history.push({ scene, target, point });
    navigate(
      {
        ...initial,
        level,
        region:
          level === "work"
            ? workRegion(index)
            : galaxy
              ? regionAt(galaxy, 0)
              : scene.region,
        system:
          level === "system" ? index : level === "world" ? scene.system : 0,
        index,
        ...(scene.level === "opening" && level === "field"
          ? {
              turn: scene.turn,
              time: paused ? 0 : scene.time,
              tilt: scene.tilt,
            }
          : {}),
      },
      point,
    );
  }
  function returnToParent() {
    const previous = history.pop();
    if (!previous) return;
    if (previous.scene.level === "field" && scene.level === "galaxy")
      restoreGalaxy = scene.region.galaxy.address;
    else restoreGalaxy = undefined;
    navigate(previous.scene, previous.point, true, previous.target);
    if (!travel && scene.level !== "field")
      (
        targets[previous.target] ?? (scene.level === "opening" ? explore : back)
      ).focus();
  }
  function target(name: string, level: Level, index: number, work = false) {
    const el = document.createElement("button"),
      label = document.createElement("span");
    el.className = "target";
    el.dataset.destination = level;
    label.textContent = name;
    el.append(label);
    if (work) el.dataset.work = String(index);
    const n = targets.length;
    el.onclick = () => enter(level, index, n);
    objects.append(el);
    targets.push(el);
    return el;
  }
  function update() {
    const s = scene,
      opening = s.level === "opening";
    if (opening) delete root.dataset.scale;
    else root.dataset.scale = s.level;
    explore.hidden = !opening;
    back.hidden = document.querySelector<HTMLElement>("#zoom")!.hidden =
      opening;
    const deep = s.level === "galaxy";
    button("depth").hidden = !deep && s.level !== "work";
    button("depth").textContent = deep ? "Deep field" : "Locate";
    button("previous").hidden = button("next").hidden = opening;
    document.querySelector<HTMLElement>("#atlas")!.hidden = opening;
    const group = deep
      ? "region"
      : s.level === "field"
        ? "sector"
        : "destination";
    button("previous").disabled = deep && s.region.number === 0;
    button("next").disabled = deep && s.region.number === 1;
    if (
      (s.level === "phenomenon" && s.region.sights.length === 1) ||
      (s.level === "system" && s.region.systems.length === 1) ||
      (s.level === "world" &&
        s.region.systems[s.system]!.worlds.length === 1) ||
      (s.level === "work" && works.length === 1)
    )
      button("previous").hidden = button("next").hidden = true;
    for (const id of ["previous", "next"]) {
      const label = (id === "previous" ? "Previous " : "Next ") + group;
      button(id).title = label;
      button(id).setAttribute("aria-label", label);
    }
    document.querySelector<HTMLElement>("#detail")!.hidden = s.level !== "work";
    targets = [];
    locations = [];
    objects.replaceChildren();
    fieldButtons.clear();
    const { galaxy, systems, sights, number } = s.region;
    const level = coordinates;
    level.textContent = "";
    switch (s.level) {
      case "opening":
        title.textContent = "The Universe";
        break;
      case "field":
        title.textContent = "Deep field";
        break;
      case "galaxy":
        title.textContent = galaxy.name;
        level.textContent = `${galaxy.shape} · ${number + 1}`;
        systems.forEach((_, i) => target(systemName(s, i), "system", i));
        sights.forEach((name, i) => target(name, "phenomenon", i));
        published(s).forEach((group) => {
          const i = group[0]!;
          const multiple = group.length > 1;
          const el = target(
            multiple
              ? `${group.length} published works`
              : works[i]!.link.textContent!,
            "work",
            i,
            true,
          );
          if (multiple) {
            el.dataset.cluster = String(group.length);
            el.onclick = () => openWorks(group);
          }
        });
        break;
      case "system":
        level.textContent = systems[s.system]!.binary
          ? "Binary system"
          : systems[s.system]!.type;
        title.textContent = systemName(s, s.system);
        systems[s.system]!.worlds.forEach((_, i) =>
          target(worldName(s, i), "world", i),
        );
        break;
      case "world":
        level.textContent = systems[s.system]!.worlds[s.index]!.type;
        title.textContent = worldName(s, s.index);
        break;
      case "phenomenon":
        level.textContent = galaxy.name;
        title.textContent = sights[s.index]!;
        break;
      case "work": {
        const work = works[s.index]!;
        title.textContent = `V–${work.seed.toString(36).toUpperCase()}`;
        level.textContent = `${work.type} · ${galaxy.name}`;
        const link = document.querySelector<HTMLAnchorElement>("#poem")!;
        link.href = work.link.dataset.path!;
        link.textContent = work.link.textContent + " ↗";
      }
    }
    if (
      !opening &&
      !document.activeElement?.closest("#atlas button:not([hidden])")
    )
      back.focus({ preventScroll: true });
  }
  function visitWork(index: number) {
    navigate(
      {
        ...initial,
        level: "work",
        index,
        region: workRegion(index),
      },
      { x: w / 2, y: h / 2 },
    );
  }
  function cycle(step: number) {
    const { region, level } = scene;
    if (level === "field") {
      navigate({ ...scene, turn: scene.turn + step }, { x: w / 2, y: h / 2 });
      return;
    }
    if (level === "galaxy") {
      const n = region.number + step;
      if (n < 0 || n > 1) return;
      navigate(
        { ...initial, level, region: regionAt(region.galaxy, n) },
        { x: w * (0.5 + 0.22 * step), y: h * 0.5 },
      );
      return;
    }
    const length =
      level === "work"
        ? works.length
        : level === "system"
          ? region.systems.length
          : level === "phenomenon"
            ? region.sights.length
            : region.systems[scene.system]!.worlds.length;
    const index = (scene.index + step + length) % length;
    if (level === "work") {
      visitWork(index);
      return;
    }
    navigate(
      {
        ...scene,
        index,
        system: scene.level === "system" ? index : scene.system,
        turn: 0,
        time: 0,
      },
      { x: w * 0.5 + step * w * 0.3, y: h * 0.5 },
    );
  }
  function setMotion(stop: boolean) {
    paused = stop;
    velocity = 0;
    if (stop) {
      travel = undefined;
      objects.removeAttribute("inert");
    }
    motion.title = paused ? "Resume motion" : "Pause motion";
    motion.setAttribute("aria-label", motion.title);
    motion
      .querySelector("path")!
      .setAttribute("d", paused ? "M7 5l11 7-11 7z" : "M9 5v14M15 5v14");
    request();
  }
  function reset() {
    scene.turn = scene.time = scene.tilt = velocity = 0;
    scene.zoom = 1;
    request();
  }
  function zoom(factor: number, x = w / 2, y = h / 2) {
    activeUntil = performance.now() + 150;
    if (scene.level === "opening") {
      enter("field");
      return;
    }
    if (
      scene.level === "galaxy" &&
      factor < 1 &&
      scene.zoom < 0.69 &&
      !travel
    ) {
      returnToParent();
      return;
    }
    const old = scene.zoom;
    scene.zoom = clamp(
      scene.zoom * factor,
      0.6,
      scene.level === "field" ? 8 : scene.level === "world" ? 4 : 2.45,
    );
    if (scene.level === "field") {
      // Keep the galaxy beneath the wheel or pinch midpoint stationary.
      const delta = 1 / old - 1 / scene.zoom;
      scene.turn += (x / w - 0.5) * delta;
      scene.tilt += (y / h - 0.5) * delta;
    }
    request();
  }
  function orbit(dx: number, dy: number) {
    activeUntil = performance.now() + 150;
    if (scene.level === "opening") enter("field");
    if (scene.level === "field") {
      scene.turn -= dx / w / scene.zoom;
      scene.tilt -= dy / h / scene.zoom;
      request();
      return;
    }
    scene.turn += dx * 0.006;
    scene.tilt = clamp(scene.tilt + dy * 0.004, -1.25, 1.25);
    request();
  }
  gestures(
    root,
    (dx, dy) => {
      orbit(dx, dy);
      velocity =
        scene.level === "field" ? 0 : clamp(dx * 0.00022, -0.003, 0.003);
    },
    zoom,
    () => {
      if (scene.level === "opening") enter("field");
      else if (scene.level === "work") returnToParent();
    },
    "#space,.target",
  );
  explore.onclick = () => enter("field");
  back.onclick = returnToParent;
  button("depth").onclick = () => {
    if (scene.level !== "work") {
      returnToParent();
      return;
    }
    const { region, index } = scene;
    const { x, y } = region.galaxy;
    history.length = 0;
    history.push(
      { scene: { ...initial }, target: -1, point: { x: w / 2, y: h / 2 } },
      {
        scene: { ...initial, level: "field", turn: x, tilt: y },
        target: -1,
        point: { x: w / 2, y: h / 2 },
      },
    );
    navigate(
      { ...initial, level: "galaxy", region, located: index },
      { x: w / 2, y: h / 2 },
      true,
      region.systems.length + region.sights.length,
    );
    if (!travel)
      objects
        .querySelector<HTMLButtonElement>(`[data-work="${index}"]`)
        ?.focus();
  };
  button("previous").onclick = () => cycle(-1);
  button("next").onclick = () => cycle(1);
  button("help").onclick = () => guide.showModal();
  guide.onclose = request;
  let openWorks: (group?: number[]) => void;
  if (collection) {
    button("random-work").onclick = () => {
      collection.close();
      const choices =
        scene.level === "work" && scope.length > 1
          ? scope.filter((i) => i !== scene.index)
          : scope;
      enter("work", choices[Math.floor(Math.random() * choices.length)]!, -1);
    };
    const catalog = collection.querySelector<HTMLElement>(".catalog")!;
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Filter by title";
    search.setAttribute("aria-label", search.placeholder);
    const more = document.createElement("button");
    more.type = "button";
    more.textContent = "Show more";
    const count = document.createElement("span");
    count.setAttribute("role", "status");
    catalog.before(search, count);
    catalog.after(more);
    const all = works.map((_, i) => i);
    let scope = all,
      matches = all,
      shown = 0;
    function appendPage() {
      const page = matches.slice(shown, shown + 40).map((i) => works[i]!.link);
      catalog.append(...page);
      shown += page.length;
      more.hidden = shown === matches.length;
      count.textContent = search.hidden
        ? ""
        : `${shown} of ${matches.length} shown`;
      return page[0];
    }
    function filter() {
      const query = search.value.trim().toLowerCase();
      matches = query
        ? scope.filter((i) =>
            works[i]!.link.textContent!.toLowerCase().includes(query),
          )
        : scope;
      catalog.replaceChildren();
      shown = 0;
      appendPage();
      catalog.scrollTop = 0;
    }
    search.oninput = filter;
    more.onclick = () => appendPage()?.focus();
    openWorks = (group = all) => {
      scope = group;
      search.value = "";
      search.hidden = scope.length <= 40;
      collection.querySelector("h2")!.textContent =
        group === all ? "Published works" : `Cluster · ${group.length} works`;
      filter();
      collection.showModal();
    };
    if (all.length > 40) filter();
    button("works").onclick = () => openWorks();
    collection.onclose = request;
    catalog.onclick = (event) => {
      const link = (event.target as Element).closest<HTMLButtonElement>(
        "button[data-index]",
      );
      if (!link) return;
      collection.close();
      enter("work", Number(link.dataset.index), -1);
    };
  }
  const controls = document.querySelectorAll<HTMLButtonElement>("#zoom button");
  controls[0]!.onclick = () => zoom(0.83);
  controls[1]!.onclick = reset;
  controls[2]!.onclick = () => zoom(1.2);
  motion.onclick = () => setMotion(!paused);
  reduced.onchange = () => setMotion(reduced.matches);
  document.onkeydown = (e) => {
    if (guide.open || collection?.open || e.metaKey || e.altKey || e.ctrlKey)
      return;
    switch (e.key) {
      case "Escape":
        returnToParent();
        break;
      case "ArrowLeft":
        orbit(-30, 0);
        break;
      case "ArrowRight":
        orbit(30, 0);
        break;
      case "ArrowUp":
        orbit(0, -35);
        break;
      case "ArrowDown":
        orbit(0, 35);
        break;
      case "+":
      case "=":
        zoom(1.2);
        break;
      case "-":
        zoom(0.83);
        break;
      case "0":
        reset();
        break;
      case "f":
        expand.click();
        break;
      case "Enter":
        if (scene.level === "opening" && e.target === document.body)
          enter("field");
        else return;
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  document.onvisibilitychange = () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      velocity = 0;
    } else {
      last = 0;
      request();
    }
  };
  let pendingResize = 0;
  window.onresize = () => {
    if (!pendingResize)
      pendingResize = requestAnimationFrame(() => {
        pendingResize = 0;
        resize();
      });
  };
  dust.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    gpu = undefined;
    dust.hidden = true;
    root.dataset.graphics = "canvas";
    request();
  });
  dust.addEventListener("webglcontextrestored", initGPU);
  canvas.addEventListener("contextrestored", resize);
  window.onpagehide = (e) => {
    cancelAnimationFrame(pendingResize);
    pendingResize = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    if (!e.persisted) {
      disposed = true;
      planets?.dispose();
      gpu?.dispose();
      release();
    }
  };
  window.onpageshow = resize;
  document.querySelector<HTMLElement>(".tools")!.hidden =
    explore.hidden = false;
  resize();
  dust.hidden = true;
  root.dataset.graphics = "canvas";
  setMotion(paused);
  web = await filaments(512);
  request();
  disk = await spiral(w < 700 ? 768 : 1152);
  request();
}
const ctx = canvas.getContext("2d", { alpha: false });
if (ctx) void start(ctx);
else document.querySelector("#level")!.textContent = "Canvas unavailable";
