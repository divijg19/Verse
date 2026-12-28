import { button, el } from "./activity_tools";
import { nightSky } from "./sky";
import {
  aim,
  arc,
  clamp,
  fullscreen,
  gestures,
  home,
  projectDirection,
  rotate,
  unit,
  type Direction,
} from "./celestial";

// A quill on the dome. Rotate the whole figure on narrow screens.
const quill = [
  [-0.11, 0.1],
  [-0.54, 0.28],
  [-0.93, 0.61],
  [-0.38, -0.27],
  [0.05, -0.57],
  [0.52, -0.54],
  [0.94, -0.29],
  [0.47, -0.04],
  [0.18, 0.41],
] as const;
const edges = [
  [2, 1],
  [1, 0],
  [1, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [0, 7],
  [7, 6],
  [0, 8],
  [8, 7],
  [3, 0],
] as const;
export function formation(portrait: boolean): Direction[] {
  return quill.map(([x, y]) => (portrait ? unit(y, -x, 1) : unit(x, y, 1)));
}
function connections(directions: Direction[]) {
  return edges.map(([start, end]) => {
    const a = directions[start]!,
      b = directions[end]!;
    return Array.from({ length: 15 }, (_, j) => {
      const k = 14 - j;
      return unit(
        a[0] * k + b[0] * j,
        a[1] * k + b[1] * j,
        a[2] * k + b[2] * j,
      );
    });
  });
}
const preference = "verse.caelum.simple";
let simple = false;
let traced = false;
export function constellation(openPrompt: (kind: string) => void) {
  const root = el("caelum"),
    stage = el("prompt-sky"),
    viewport = el("viewport");
  const dialog = el("prompt-dialog") as HTMLDialogElement;
  const view = button("sky-view"),
    reset = button("sky-reset"),
    expand = button("sky-expand");
  const heading = el("prompt-heading");
  const panel = root.querySelector<HTMLElement>("[data-exercises]")!;
  const stars = [...stage.querySelectorAll<HTMLButtonElement>(".prompt-star")];
  const paths = el("star-lines");
  const lines = edges.map(([start, end], i) => {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("pathLength", "1");
    if (traced) line.style.animation = "none";
    else line.style.animationDelay = `${i * 65}ms`;
    return { line, start, end };
  });
  // HTMX may restore a snapshot containing paths from the previous camera.
  paths.replaceChildren(...lines.map(({ line }) => line));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const leaveFull = fullscreen(viewport, expand);
  let sky: ReturnType<typeof nightSky> | undefined;
  let selected = -1,
    rotation = home,
    zoom = 1,
    portrait = false,
    directions = formation(false);
  let points = directions.map((p) => projectDirection(p, rotation, 1));
  let paths3D = connections(directions);
  let pendingPaint = 0;
  function schedulePaint() {
    if (!pendingPaint) pendingPaint = requestAnimationFrame(paint);
  }
  // Pick a clear side in the destination view once per slew. The label
  // travels with its star without jumping between sides during the turn.
  function placeLabel(index: number) {
    const star = stars[index]!;
    const label = star.querySelector<HTMLElement>(".star-tag")!;
    const half = label.offsetWidth / 2;
    const camera = aim(directions[index]!);
    const projected = directions.map((p) =>
      projectDirection(p, camera, (radius() * 0.83) / zoom),
    );
    const sides = [
      [0, 35],
      [0, -35],
      [half + 25, 0],
      [-half - 25, 0],
    ] as const;
    let best = -Infinity;
    for (const [x, y] of sides) {
      if (Math.abs(x) + half > stage.clientWidth / 2 - 6) continue;
      const distance = (px: number, py: number) =>
        Math.hypot(
          Math.max(0, Math.abs(x - px) - half),
          Math.max(0, Math.abs(y - py) - 10),
        );
      let score = 0;
      projected.forEach((p, i) => {
        if (i !== index) score -= Math.max(0, 24 - distance(p.x, p.y)) * 6;
      });
      for (const [a, b] of edges) {
        const p = projected[a]!,
          q = projected[b]!;
        for (let j = 1; j < 12; j++) {
          if (
            distance(
              p.x + ((q.x - p.x) * j) / 12,
              p.y + ((q.y - p.y) * j) / 12,
            ) < 3
          )
            score--;
        }
      }
      if (score > best) {
        best = score;
        label.style.setProperty("--dx", `${x}px`);
        label.style.setProperty("--dy", `${y}px`);
      }
    }
  }
  let hover = 0,
    animation = 0,
    opener: Element | null = null;
  function radius() {
    const { clientWidth: w, clientHeight: h } = stage;
    return (
      zoom *
      (portrait ? Math.min(h * 0.96, w * 1.42) : Math.min(w * 0.96, h * 1.42))
    );
  }
  function paint() {
    cancelAnimationFrame(pendingPaint);
    pendingPaint = 0;
    if (simple) return;
    const { clientWidth: w, clientHeight: h } = stage;
    const r = radius(),
      box = stage.getBoundingClientRect(),
      canvas = viewport.getBoundingClientRect();
    sky?.render(
      rotation,
      r,
      box.left - canvas.left + w / 2,
      box.top - canvas.top + h / 2,
    );
    const project = (p: Direction) => projectDirection(p, rotation, r);
    points = directions.map(project);
    points.forEach((p, i) => {
      const star = stars[i]!;
      star.style.left = `${w / 2 + p.x}px`;
      star.style.top = `${h / 2 + p.y}px`;
      star.dataset.side =
        p.x < 65 - w / 2 ? "left" : p.x > w / 2 - 65 ? "right" : "centre";
      star.toggleAttribute("data-bottom", p.y > h / 2 - 45);
      const margin = Math.min(w / 2 - Math.abs(p.x), h / 2 - Math.abs(p.y));
      star.style.opacity = String(clamp(margin / 20, 0, 1));
      star.style.pointerEvents = margin <= 0 ? "none" : "";
    });
    // Normalised chords sample great circles; every endpoint is projected
    // with exactly the same camera as the button it belongs to.
    for (const [i, { line }] of lines.entries()) {
      let d = "";
      for (const [j, direction] of paths3D[i]!.entries()) {
        const p = project(direction);
        d += `${j ? "L" : "M"}${w / 2 + p.x},${h / 2 + p.y}`;
      }
      line.setAttribute("d", d);
    }
  }
  function illuminate(index: number) {
    for (const { line, start, end } of lines)
      line.classList.toggle("lit", start === index || end === index);
  }
  function mark(index: number) {
    stage.removeAttribute("data-moving");
    clearTimeout(hover);
    cancelAnimationFrame(animation);
    animation = 0;
    selected = index;
    stage.toggleAttribute("data-selected", index >= 0);
    el("star-guide").hidden = index >= 0 || simple;
    stars.forEach((star, i) =>
      star.setAttribute("aria-pressed", String(i === index)),
    );
    illuminate(index);
  }
  function select(index: number, immediate = false) {
    if (index === selected && index >= 0 && !immediate) return;
    mark(index);
    if (index >= 0) placeLabel(index);
    const path = arc(rotation, index < 0 ? home : aim(directions[index]!));
    const initialZoom = zoom,
      start = performance.now();
    const duration = clamp(260 + path.angle * 570, 300, 1120);
    stage.setAttribute("data-moving", "");
    function frame(now: number) {
      const t =
        immediate || reduced.matches
          ? 1
          : clamp((now - start) / duration, 0, 1);
      const progress = t * t * t * (10 + t * (-15 + 6 * t));
      rotation = path.at(progress);
      zoom = initialZoom + ((index < 0 ? 1 : 0.83) - initialZoom) * progress;
      paint();
      if (t < 1) animation = requestAnimationFrame(frame);
      else {
        animation = 0;
        stage.removeAttribute("data-moving");
      }
    }
    frame(start);
  }
  const resize = new ResizeObserver(() => {
    const narrow = stage.clientHeight > stage.clientWidth;
    if (narrow !== portrait) {
      portrait = narrow;
      directions = formation(narrow);
      paths3D = connections(directions);
      select(selected, true);
    } else {
      if (selected >= 0) placeLabel(selected);
      paint();
    }
  });
  function activate(i: number) {
    select(i, true);
    openPrompt(stars[i]!.dataset.kind!);
    opener = document.activeElement;
    dialog.showModal();
    (button("again").disabled
      ? button("close-prompt")
      : button("again")
    ).focus();
  }
  const arrows: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  function neighbour(i: number, dx: number, dy: number) {
    const origin = points[i]!;
    let next = i,
      best = Infinity;
    points.forEach(({ x, y }, j) => {
      const u = x - origin.x,
        v = y - origin.y,
        forward = u * dx + v * dy;
      if (forward <= 0) return;
      const score = (u * u + v * v) / forward;
      if (score < best) {
        best = score;
        next = j;
      }
    });
    stars[next]!.focus({ preventScroll: true });
  }
  stars.forEach((star, i) => {
    star.querySelector<HTMLElement>(".star-core")!.style.animationDelay =
      `${-i * 1.7}s`;
    // Layout can generate pointerenter without any input while rotating.
    // Only actual mouse movement starts a new intent timer.
    star.onpointermove = (e) => {
      if (
        e.pointerType !== "mouse" ||
        dialog.open ||
        selected === i ||
        animation
      )
        return;
      illuminate(i);
      clearTimeout(hover);
      hover = window.setTimeout(() => select(i), 270);
    };
    star.onpointerleave = () => {
      clearTimeout(hover);
      illuminate(selected);
    };
    star.onfocus = () => {
      if (star.matches(":focus-visible") && star !== opener) select(i);
    };
    star.onkeydown = (e) => {
      const dir = arrows[e.key];
      if (dir) {
        e.preventDefault();
        neighbour(i, ...dir);
      }
    };
    star.onclick = (e) => {
      if (!e.detail || selected === i) activate(i);
      else select(i);
    };
  });
  reset.onclick = () => select(-1);
  gestures(
    stage,
    (dx, dy) => {
      mark(-1);
      const [x, y, z] = rotate([0, 0, 1], rotation);
      // Bound the gaze to the upper hemisphere.
      const r = Math.max(1, radius());
      rotation = aim(
        unit(-x - (2 * dx) / r, -y - (2 * dy) / r, Math.max(0.36, z)),
      );
      schedulePaint();
    },
    (factor) => {
      zoom = clamp(zoom * factor, 0.75, 1.55);
      schedulePaint();
    },
    () => select(-1),
  );
  function outside(e: PointerEvent) {
    if (simple || root.querySelector("dialog[open]")) return;
    if (
      e.target instanceof Element &&
      !e.target.closest("button,a,#prompt-sky")
    )
      select(-1);
  }
  function escape(e: KeyboardEvent) {
    if (simple || root.querySelector("dialog[open]")) return;
    if (e.key === "Escape" || e.key === "0") select(-1);
  }
  document.addEventListener("pointerdown", outside);
  document.addEventListener("keydown", escape);
  button("close-prompt").onclick = () => dialog.close();
  dialog.onclose = () => {
    if (dialog.open) return;
    if (opener === document.activeElement && opener?.matches(".prompt-star"))
      stars[selected]?.focus({ preventScroll: true });
    opener = null;
  };
  for (const modal of root.querySelectorAll("dialog")) {
    modal.onclick = (e) => {
      if (e.target !== modal) return;
      const b = modal.getBoundingClientRect();
      if (
        e.clientX < b.left ||
        e.clientX > b.right ||
        e.clientY < b.top ||
        e.clientY > b.bottom
      )
        modal.close();
    };
  }
  function renderView(restore = false) {
    root.toggleAttribute("data-sky", !simple);
    stage.hidden =
      reset.hidden =
      button("sky-location").hidden =
      button("close-prompt").hidden =
        simple;
    expand.hidden = simple || !document.fullscreenEnabled;
    view.hidden = false;
    view.setAttribute(
      "aria-label",
      simple ? "Return to sky" : "Use simple view",
    );
    if (simple) {
      resize.disconnect();
      sky?.destroy();
      sky = undefined;
      if (document.fullscreenElement === viewport)
        void document.exitFullscreen();
      el("simple-prompts").append(panel);
      heading.textContent = "Prompt";
    } else {
      traced = true;
      dialog.append(panel);
      sky = nightSky(stage);
      resize.observe(stage);
    }
    const kind = (el("prompt-type") as HTMLSelectElement).value;
    select(
      restore && !simple
        ? stars.findIndex((star) => star.dataset.kind === kind)
        : -1,
      true,
    );
  }
  try {
    simple = localStorage.getItem(preference) === "true";
  } catch {
    /* Memory only. */
  }
  view.onclick = () => {
    simple = !simple;
    try {
      localStorage.setItem(preference, String(simple));
    } catch {
      /* Memory only. */
    }
    renderView(true);
  };
  renderView();
  return {
    sync(kind: string) {
      if (simple) return;
      heading.textContent = kind;
      if (dialog.open)
        select(
          stars.findIndex((star) => star.dataset.kind === kind),
          true,
        );
    },
    destroy() {
      cancelAnimationFrame(pendingPaint);
      paths.replaceChildren();
      clearTimeout(hover);
      cancelAnimationFrame(animation);
      resize.disconnect();
      sky?.destroy();
      leaveFull();
      if (document.fullscreenElement === viewport)
        void document.exitFullscreen();
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    },
  };
}
