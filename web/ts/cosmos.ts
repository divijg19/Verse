import { flare, glow, sky, spiral, world } from "./galaxy";

const systems = [
  { name: "Vesper", color: "#ffbd78", worlds: ["Cinder", "Aurelia", "Ember"] },
  { name: "Lyra", color: "#92dfff", worlds: ["Pelagos", "Cirrus", "Rime"] },
  { name: "Iris", color: "#e5afff", worlds: ["Mauve", "Opal", "Dusk"] },
];
const colors = [
  "#cd5a35",
  "#deac66",
  "#c38067",
  "#3689ab",
  "#82b4d1",
  "#87d8df",
  "#9458aa",
  "#c795b2",
  "#735596",
];
const descriptions = [
  "A coast of molten glass.",
  "Ochre storms beneath a halo of ice.",
  "A desert of iron and ash.",
  "An ocean without a shore.",
  "A thousand ribbons of wind.",
  "Frozen seas under a blue sun.",
  "Amethyst mountains in the mist.",
  "Rings of pearl and stone.",
  "A world of endless twilight.",
];
const tau = 2 * Math.PI;
const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
const root = document.querySelector("main")!;
const canvas = document.querySelector("canvas")!;
const title = document.querySelector("h1")!;
const button = (id: string) =>
  document.querySelector<HTMLButtonElement>("#" + id)!;
const explore = button("explore"),
  back = button("back"),
  motion = button("motion");
const zoom = document.querySelector<HTMLElement>("#zoom")!;
const detail = document.querySelector<HTMLElement>("#detail")!;
const guide = document.querySelector("dialog")!;
const objects = document.querySelector<HTMLElement>("#objects")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

async function start(ctx: CanvasRenderingContext2D) {
  let w = 0,
    h = 0,
    background: HTMLCanvasElement;
  let disk = await spiral(384);
  let scale = 0,
    system = 0,
    planet = 0,
    angle = 0,
    tilt = 0,
    mag = 1;
  let paused = reduced.matches,
    frame = 0,
    last = 0,
    elapsed = 0;
  let pointer: { x: number; y: number } | undefined;
  const pointers = new Map<number, { x: number; y: number }>();
  let surface: ReturnType<typeof world> | undefined;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    background = sky(Math.round(w * ratio), Math.round(h * ratio));
    request();
  }
  function request() {
    if (!frame && !document.hidden && !guide.open)
      frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    if (document.hidden || guide.open) return;
    if (!paused) {
      request();
      if (now - last < (w < 700 ? 31 : 15)) return;
      elapsed += Math.min(50, now - last) / 1000;
    }
    last = now;
    const cx = w / 2,
      cy = h * 0.51,
      unit = Math.min(w, h);
    const dx = pointer ? pointer.x / w - 0.5 : 0,
      dy = pointer ? pointer.y / h - 0.5 : 0;
    ctx.drawImage(background, -10 + dx * 12, -10 + dy * 12, w + 20, h + 20);
    ctx.save();
    ctx.translate(cx, cy);
    const spin = elapsed * 0.018 + angle;
    const portrait = h > w * 1.2;
    const radius = Math.min(w * (portrait ? 0.79 : 0.56), h * 0.74) * mag;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = scale < 2 ? 1 : 0.24;
    if (scale >= 2) ctx.translate(-w * 0.37, -h * 0.24);
    ctx.rotate((portrait ? -0.78 : -0.36) + dx * 0.09);
    ctx.scale(1, clamp(0.48 + tilt + dy * 0.12, 0.22, 0.94));
    ctx.rotate(spin);
    ctx.drawImage(disk, -radius, -radius, 2 * radius, 2 * radius);
    ctx.restore();
    const star = systems[system]!;
    if (scale < 3) {
      ctx.globalCompositeOperation = "lighter";
      const size = scale === 2 ? unit * 0.028 * mag : radius * 0.009;
      glow(ctx, 0, 0, size * 6, scale === 2 ? star.color + "4a" : "#ffbc7166");
      flare(ctx, 0, 0, size, scale === 2 ? star.color : "#ffdcb4");
      ctx.globalCompositeOperation = "source-over";
    }
    if (scale === 3) {
      const kind = system * 3 + planet,
        color = colors[kind]!;
      const r = unit * 0.21 * mag;
      surface ??= world(kind, color);
      ctx.rotate(-0.25 + tilt);
      glow(ctx, 0, 0, r * 1.6, color + "88");
      function rings(front: boolean) {
        if (planet !== 1) return;
        for (let j = 0; j < 32; j++) {
          if (j === 12 || j === 13) continue;
          const orbit = r * (1.24 + j * 0.016);
          ctx.strokeStyle = color + (j % 4 ? "88" : "ce");
          ctx.lineWidth = r * 0.009;
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            orbit,
            orbit * 0.23,
            0,
            front ? 0 : Math.PI,
            front ? Math.PI : tau,
          );
          ctx.stroke();
        }
      }
      rings(false);
      ctx.drawImage(surface(spin * 3), -r, -r, 2 * r, 2 * r);
      rings(true);
      const moon = spin * 4;
      if (Math.sin(moon) > 0 || Math.abs(Math.cos(moon)) > 0.77) {
        const x = Math.cos(moon) * r * 1.36,
          y = Math.sin(moon) * r * 0.48;
        ctx.fillStyle = "#cdc3bb";
        ctx.beginPath();
        ctx.arc(x, y, r * 0.057, 0, tau);
        ctx.fill();
        glow(ctx, x + r * 0.02, y + r * 0.02, r * 0.07, "#151226");
      }
    }
    objects.querySelectorAll("button").forEach((target, i) => {
      const orbit = scale === 2 ? 0.63 + i * 0.17 : 0.88;
      const rx = Math.min(w * 0.33, h * 0.52) * orbit * clamp(mag, 0.78, 1.12);
      const ry = Math.min(h * 0.225, w * 0.41) * orbit * clamp(mag, 0.8, 1.1);
      const a = (i * tau) / 3 + spin * (scale === 2 ? 2 : 1) - 0.38;
      const x = rx * Math.cos(a),
        y = ry * Math.sin(a) + clamp(tilt, -0.18, 0.18) * ry * Math.cos(a);
      const near = pointer
        ? Math.max(
            0,
            1 - Math.hypot(pointer.x - cx - x, pointer.y - cy - y) / 100,
          )
        : 0;
      const color = scale === 2 ? colors[system * 3 + i]! : systems[i]!.color;
      if (scale === 2) {
        ctx.save();
        ctx.transform(1, (clamp(tilt, -0.18, 0.18) * ry) / rx, 0, 1, 0, 0);
        ctx.strokeStyle = `rgba(239,221,194,${0.22 + 0.44 * near})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, tau);
        ctx.stroke();
        ctx.restore();
        glow(ctx, x, y, 26 + near * 18, color + "66");
        const g = ctx.createRadialGradient(x - 4, y - 3, 1, x, y, 12);
        g.addColorStop(0, "white");
        g.addColorStop(0.32, color);
        g.addColorStop(1, "#050513");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, tau);
        ctx.fill();
      } else flare(ctx, x, y, 3 + near * 2, color);
      target.style.left = `${Math.round(cx + x)}px`;
      target.style.top = `${Math.round(cy + y)}px`;
    });
    ctx.restore();
    if (pointer) {
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, pointer.x, pointer.y, 90, "#98bdff15");
      for (let i = 0; i < 32; i++) {
        const a = i * 2.4 + elapsed * 0.35,
          r = 12 + i * 2.1;
        ctx.fillStyle = "#ffedcf8c";
        ctx.fillRect(
          pointer.x + r * Math.cos(a),
          pointer.y + r * Math.sin(a),
          1.2,
          1.2,
        );
      }
      ctx.globalCompositeOperation = "source-over";
    }
  }
  function reset() {
    angle = tilt = elapsed = 0;
    mag = 1;
    request();
  }
  function visit(next: number, index = 0) {
    const previous = scale;
    scale = next;
    if (next === 2 && previous === 1) system = index;
    if (next === 3) planet = index;
    const star = systems[system]!;
    if (next) root.dataset.scale = String(next);
    else delete root.dataset.scale;
    title.textContent = [
      "The Universe",
      "The Spiral",
      star.name,
      star.worlds[planet]!,
    ][next]!;
    document.querySelector("#level")!.textContent = [
      "✧",
      "Galaxy",
      "Stellar system",
      star.name + "  /  0" + (planet + 1),
    ][next]!;
    explore.hidden = next !== 0;
    back.hidden = zoom.hidden = !next;
    detail.hidden = next !== 3;
    surface = undefined;
    objects.replaceChildren();
    if (next === 1 || next === 2) {
      const names = next === 1 ? systems.map((s) => s.name) : star.worlds;
      names.forEach((name, i) => {
        const target = document.createElement("button");
        target.className = "target";
        const label = document.createElement("span");
        label.textContent = name;
        target.append(label);
        target.onclick = () => visit(next + 1, i);
        objects.append(target);
      });
    } else if (next === 3) {
      const kind = system * 3 + planet;
      detail.querySelector("p")!.textContent = descriptions[kind]!;
      const poem = detail.querySelector("a");
      if (poem) {
        const works = detail
          .querySelector("template")!
          .content.querySelectorAll("a");
        const work = works[kind % works.length]!;
        poem.href = work.href;
        poem.textContent = "Read · " + work.textContent + " ↗";
      }
    }
    reset();
    if (!paused && !reduced.matches)
      canvas.animate(
        [
          { opacity: 0.25, transform: "scale(1.16)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 580, easing: "ease-out" },
      );
    if (!next) explore.focus();
    else if (previous > next)
      objects.querySelectorAll("button")[next === 1 ? system : planet]?.focus();
    else back.focus();
  }
  function setMotion(stop: boolean) {
    paused = stop;
    motion.title = paused ? "Resume motion" : "Pause motion";
    motion.setAttribute("aria-label", motion.title);
    motion
      .querySelector("path")!
      .setAttribute("d", paused ? "M7 5l11 7-11 7z" : "M9 5v14M15 5v14");
    request();
  }
  function magnify(amount: number) {
    mag = clamp(mag * amount, 0.65, 1.55);
    request();
  }
  function rotate(x: number, y: number) {
    angle += x * 0.007;
    tilt = clamp(tilt + y * 0.003, -0.25, 0.4);
    request();
  }
  explore.onclick = () => visit(1);
  back.onclick = () => visit(scale - 1);
  motion.onclick = () => setMotion(!paused);
  reduced.onchange = () => setMotion(reduced.matches);
  button("help").onclick = () => guide.showModal();
  guide.onclose = request;
  const controls = zoom.querySelectorAll("button");
  controls[0]!.onclick = () => magnify(0.85);
  controls[1]!.onclick = reset;
  controls[2]!.onclick = () => magnify(1.18);
  document.onkeydown = (e) => {
    if (guide.open || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "Escape":
        if (scale) visit(scale - 1);
        break;
      case "ArrowLeft":
        rotate(-22, 0);
        break;
      case "ArrowRight":
        rotate(22, 0);
        break;
      case "ArrowUp":
        rotate(0, -22);
        break;
      case "ArrowDown":
        rotate(0, 22);
        break;
      case "+":
      case "=":
        magnify(1.15);
        break;
      case "-":
        magnify(0.87);
        break;
      case "0":
        reset();
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  canvas.onwheel = (e) => {
    if (!e.ctrlKey) {
      e.preventDefault();
      magnify(Math.exp(-e.deltaY * 0.001));
    }
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  root.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!paused && !reduced.matches && e.pointerType === "mouse") {
      pointer = { x: e.clientX, y: e.clientY };
      request();
    }
    if (!old) return;
    const other = [...pointers.values()].find((p) => p !== old);
    if (other) {
      const before = Math.hypot(other.x - old.x, other.y - old.y);
      if (before > 0)
        magnify(Math.hypot(other.x - e.clientX, other.y - e.clientY) / before);
    } else rotate(e.clientX - old.x, e.clientY - old.y);
    old.x = e.clientX;
    old.y = e.clientY;
  };
  canvas.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId);
  };
  root.onpointerleave = () => {
    pointer = undefined;
    request();
  };
  document.onvisibilitychange = request;
  window.onresize = resize;
  canvas.addEventListener("contextrestored", resize);
  document.querySelector<HTMLElement>(".tools")!.hidden =
    explore.hidden = false;
  resize();
  setMotion(paused);
  disk = await spiral(innerWidth < 700 ? 800 : 1280);
  request();
}
const ctx = canvas.getContext("2d", { alpha: false });
if (ctx) void start(ctx);
else document.querySelector("#level")!.textContent = "Canvas unavailable";
