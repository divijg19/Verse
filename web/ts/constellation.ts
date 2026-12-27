import { button, el } from "./activity_tools";
import { nightSky } from "./sky";

// Positions are fractions of the sky inside the rails. Leave the centre
// empty for the selected star, its label and its activation target.
const positions = [
  [0.53, 0.07],
  [0.26, 0.21],
  [0.085, 0.4],
  [0.18, 0.69],
  [0.405, 0.91],
  [0.66, 0.8],
  [0.9, 0.92],
  [0.915, 0.46],
  [0.81, 0.16],
] as const;
const edges = [
  [0, 1],
  [1, 2],
  [1, 3],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [5, 7],
  [7, 8],
  [8, 0],
] as const;
const centre = { x: 0.5, y: 0.42 };
const preference = "verse.caelum.simple";
let simple = false;

export function constellation(openPrompt: (type: string) => void) {
  const root = el("caelum");
  const stage = el("prompt-sky");
  const panel = root.querySelector<HTMLElement>("[data-exercises]")!;
  const dialog = el("prompt-dialog") as HTMLDialogElement;
  const view = button("sky-view");
  const choice = button("star-choice");
  const caption = el("star-caption");
  const heading = el("prompt-heading");
  const stars = [...stage.querySelectorAll<HTMLButtonElement>(".prompt-star")];
  const cores = stars.map((star) =>
    star.querySelector<HTMLElement>(".star-core")!,
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = -1;
  let opener: Element | null = null;
  let hover = 0;
  let animation = 0;
  let stopSky: (() => void) | undefined;
  const lines = edges.map(([a, b]) => {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    el("star-lines").append(line);
    return { line, start: a, end: b };
  });

  const points = positions.map(([x, y]) => ({ x: Number(x), y: Number(y) }));
  function paint() {
    const { clientWidth: w, clientHeight: h } = stage;
    for (const [i, p] of points.entries()) {
      const [x, y] = positions[i]!;
      cores[i]!.style.left = `${24 + (p.x - x) * w}px`;
      cores[i]!.style.top = `${24 + (p.y - y) * h}px`;
    }
    for (const { line, start, end } of lines) {
      line.setAttribute("x1", String(points[start]!.x * w));
      line.setAttribute("y1", String(points[start]!.y * h));
      line.setAttribute("x2", String(points[end]!.x * w));
      line.setAttribute("y2", String(points[end]!.y * h));
    }
  }
  const resize = new ResizeObserver(paint);
  function select(index: number, immediate = false) {
    clearTimeout(hover);
    if (selected === index && !immediate) return;
    selected = index;
    cancelAnimationFrame(animation);
    stage.toggleAttribute("data-selected", index >= 0);
    el("star-guide").hidden = index >= 0 || simple;
    stars.forEach((star, i) =>
      star.setAttribute("aria-pressed", String(i === index)),
    );
    for (const { line, start, end } of lines)
      line.classList.toggle("lit", start === index || end === index);
    choice.hidden = index < 0;
    caption.hidden = true;
    const star = stars[index];
    if (star) {
      caption.querySelector("span")!.textContent = star.dataset.kind!;
      caption.querySelector("small")!.textContent = star.dataset.hint!;
      choice.setAttribute("aria-label", `Open ${star.dataset.kind}`);
    }
    const from = points.map((p) => ({ ...p }));
    const start = performance.now();
    function frame(now: number) {
      const t =
        immediate || reduced.matches
          ? 1
          : Math.min(1, Math.max(0, (now - start) / 540));
      const progress = 1 - (1 - t) ** 3;
      points.forEach((point, i) => {
        const [x, y] = positions[i]!;
        point.x =
          from[i]!.x + ((i === index ? centre.x : x) - from[i]!.x) * progress;
        point.y =
          from[i]!.y + ((i === index ? centre.y : y) - from[i]!.y) * progress;
      });
      paint();
      if (t < 1) animation = requestAnimationFrame(frame);
      else caption.hidden = index < 0;
    }
    frame(start);
  }

  function activate(index: number) {
    select(index, true);
    openPrompt(stars[index]!.dataset.kind!);
    opener = document.activeElement;
    dialog.showModal();
    button("again").disabled
      ? button("close-prompt").focus()
      : button("again").focus();
  }
  const directions: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  function neighbour(index: number, dx: number, dy: number) {
    const [x, y] = positions[index]!;
    let best = Infinity;
    let next = index;
    positions.forEach(([a, b], i) => {
      const u = (a - x) * stage.clientWidth;
      const v = (b - y) * stage.clientHeight;
      const forward = u * dx + v * dy;
      if (forward <= 0) return;
      const score = (u * u + v * v) / forward;
      if (score < best) {
        best = score;
        next = i;
      }
    });
    stars[next]!.focus();
  }
  stars.forEach((star, i) => {
    const [x, y] = positions[i]!;
    star.style.left = `${100 * x}%`;
    star.style.top = `${100 * y}%`;
    star.dataset.side = x < 0.25 ? "left" : x > 0.75 ? "right" : "centre";
    star.toggleAttribute("data-bottom", y > 0.7);
    cores[i]!.style.animationDelay = `${-i * 1.7}s`;
    star.onpointerenter = (event) => {
      if (event.pointerType !== "mouse" || dialog.open) return;
      clearTimeout(hover);
      hover = window.setTimeout(() => select(i), 300);
    };
    star.onpointerleave = () => clearTimeout(hover);
    star.onfocus = () => {
      if (star.matches(":focus-visible") && star !== opener) select(i);
    };
    star.onkeydown = (event) => {
      const direction = directions[event.key];
      if (direction) {
        event.preventDefault();
        neighbour(i, ...direction);
      }
    };
    star.onclick = (event) => {
      if (event.detail === 0 || selected === i) activate(i);
      else select(i);
    };
  });
  choice.onclick = () => {
    if (selected >= 0) activate(selected);
  };
  function outside(event: PointerEvent) {
    if (simple || root.querySelector("dialog[open]")) return;
    if (event.target instanceof Element && !event.target.closest("button, a"))
      select(-1);
  }
  document.addEventListener("pointerdown", outside);
  function escape(event: KeyboardEvent) {
    if (
      event.key === "Escape" &&
      !root.querySelector("dialog[open]") &&
      !simple
    )
      select(-1);
  }
  document.addEventListener("keydown", escape);
  button("close-prompt").onclick = () => dialog.close();
  // A native dialog restores focus before firing close. The author may have
  // switched categories, so the original opener can now be the wrong star.
  dialog.onclose = () => {
    if (dialog.open) return;
    if (opener === document.activeElement && opener?.matches(".prompt-star"))
      stars[selected]?.focus();
    opener = null;
  };
  for (const modal of root.querySelectorAll("dialog")) {
    modal.onclick = (event) => {
      if (event.target !== modal) return;
      const bounds = modal.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        modal.close();
    };
  }
  function renderView(restore = false) {
    root.toggleAttribute("data-sky", !simple);
    stage.hidden =
      button("sky-location").hidden =
      button("close-prompt").hidden =
        simple;
    view.setAttribute(
      "aria-label",
      simple ? "Return to sky" : "Use simple view",
    );
    view.hidden = false;
    const kind = (el("prompt-type") as HTMLSelectElement).value;
    select(
      restore && !simple
        ? stars.findIndex((star) => star.dataset.kind === kind)
        : -1,
      true,
    );
    if (simple) {
      resize.disconnect();
      stopSky?.();
      stopSky = undefined;
      el("simple-prompts").append(panel);
      heading.textContent = "Prompt";
    } else {
      dialog.append(panel);
      resize.observe(stage);
      stopSky = nightSky(stage);
    }
  }
  try {
    simple = localStorage.getItem(preference) === "true";
  } catch {
    /* In-memory preference. */
  }
  view.onclick = () => {
    simple = !simple;
    try {
      localStorage.setItem(preference, String(simple));
    } catch {
      /* Storage is optional. */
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
      clearTimeout(hover);
      cancelAnimationFrame(animation);
      resize.disconnect();
      stopSky?.();
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    },
  };
}
