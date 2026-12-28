// Right-handed sky frame: west, south, zenith. Quaternions are [x,y,z,w].
export type Direction = [number, number, number];
export type Rotation = [number, number, number, number];
export const home: Rotation = [0, 0, 0, 1];
export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
export function unit(x: number, y: number, z: number): Direction {
  const r = Math.hypot(x, y, z);
  return [x / r, y / r, z / r];
}
export function rotate(
  [x, y, z]: Direction,
  [a, b, c, d]: Rotation,
): Direction {
  const u = 2 * (b * z - c * y),
    v = 2 * (c * x - a * z),
    w = 2 * (a * y - b * x);
  return [
    x + d * u + b * w - c * v,
    y + d * v + c * u - a * w,
    z + d * w + a * v - b * u,
  ];
}
export function aim([x, y, z]: Direction): Rotation {
  const r = Math.sqrt(2 * (1 + z));
  return r < 1e-7 ? [1, 0, 0, 0] : [y / r, -x / r, 0, r / 2];
}
export function arc(a: Rotation, b: Rotation) {
  const dot = a.reduce((sum, x, i) => sum + x * b[i]!, 0);
  const angle = Math.acos(Math.min(1, Math.abs(dot)));
  const sin = Math.sin(angle);
  return {
    angle: angle * 2,
    at(t: number): Rotation {
      if (angle < 1e-7) return b;
      const u = Math.sin((1 - t) * angle) / sin,
        v = (Math.sin(t * angle) / sin) * (dot < 0 ? -1 : 1);
      return a.map((n, i) => n * u + b[i]! * v) as Rotation;
    },
  };
}
export function projectDirection(
  point: Direction,
  rotation: Rotation,
  radius: number,
) {
  const [x, y, z] = rotate(point, rotation);
  const k = radius / Math.max(0.001, 1 + z);
  return { x: x * k, y: y * k, z };
}

// Preserve native button clicks until the pointer moves far enough to drag.
export function gestures(
  surface: HTMLElement,
  pan: (dx: number, dy: number) => void,
  zoom: (factor: number, x: number, y: number) => void,
  tap?: () => void,
  selector?: string,
) {
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = false;
  surface.onpointerdown = (e) => {
    if (e.button !== 0) return;
    if (
      selector
        ? !(e.target instanceof Element && e.target.closest(selector))
        : e.target !== surface
    )
      return;
    if (e.target === surface) surface.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = pointers.size > 1;
  };
  surface.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const dx = e.clientX - old.x,
      dy = e.clientY - old.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    if (!surface.hasPointerCapture(e.pointerId))
      surface.setPointerCapture(e.pointerId);
    const other = [...pointers.values()].find((p) => p !== old);
    if (other) {
      const before = Math.hypot(other.x - old.x, other.y - old.y);
      if (before > 2)
        zoom(
          Math.hypot(other.x - e.clientX, other.y - e.clientY) / before,
          (other.x + e.clientX) / 2,
          (other.y + e.clientY) / 2,
        );
    } else pan(dx, dy);
    old.x = e.clientX;
    old.y = e.clientY;
  };
  surface.onpointerup = (e) => {
    pointers.delete(e.pointerId);
  };
  // Touch browsers dispatch a compatibility click after pointerup. Wait for
  // that click before inserting targets at the previous pointer position.
  surface.onclick = (e) => {
    if (moved || !(e.target instanceof Element) || e.target.closest("button"))
      return;
    if (selector ? e.target.matches(selector) : e.target === surface) tap?.();
  };
  if (selector)
    surface.addEventListener(
      "click",
      (e) => {
        if (
          moved &&
          e.detail &&
          e.target instanceof Element &&
          e.target.closest(selector)
        ) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true,
    );
  surface.onlostpointercapture = surface.onpointercancel = (e) => {
    if (e.type === "pointercancel" || !surface.hasPointerCapture(e.pointerId))
      pointers.delete(e.pointerId);
  };
  surface.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if (
      selector &&
      !(e.target instanceof Element && e.target.closest(selector))
    )
      return;
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY, -160, 160) * 0.0016), e.clientX, e.clientY);
  };
}

export function fullscreen(target: HTMLElement, button: HTMLButtonElement) {
  function update() {
    const active = document.fullscreenElement === target;
    button.setAttribute("aria-pressed", String(active));
    button.title = active ? "Exit fullscreen" : "Fullscreen";
    button.setAttribute("aria-label", button.title);
  }
  if (!document.fullscreenEnabled) {
    button.hidden = true;
    return () => {};
  }
  update();
  button.onclick = () => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : target.requestFullscreen();
    change.catch(() => {
      button.title = "Fullscreen unavailable";
    });
  };
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}
