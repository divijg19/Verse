import { button, el, field } from "./activity_tools";
import {
  home,
  projectDirection,
  type Direction,
  type Rotation,
} from "./celestial";

type Place = { lat: number; lon: number };
const illustrative = { lat: 35, lon: 0 };
let place = illustrative;
const rad = Math.PI / 180;

/** Mean local sidereal angle in degrees, east longitude positive. */
export function sidereal(time: number, longitude: number) {
  const days = (time - Date.UTC(2000, 0, 1, 12)) / 86400000;
  return (280.46061837 + 360.98564736629 * days + longitude) % 360;
}

/** Stereographic projection onto the plane tangent to the zenith.
 * North is up and east is left, as seen when looking up. */
function horizontal(
  lat: number,
  meridian: number,
  ra: number,
  dec: number,
): Direction {
  const hour = (meridian - ra) * rad;
  const equator = Math.cos(dec * rad) * Math.cos(hour);
  const pole = Math.sin(dec * rad);
  const up = Math.sin(lat * rad) * pole + Math.cos(lat * rad) * equator;
  return [
    Math.cos(dec * rad) * Math.sin(hour),
    Math.sin(lat * rad) * equator - Math.cos(lat * rad) * pole,
    up,
  ];
}

export function project(
  lat: number,
  meridian: number,
  ra: number,
  dec: number,
) {
  const p = horizontal(lat, meridian, ra, dec);
  return p[2] < 0 ? null : projectDirection(p, home, 1);
}

// J2000 galactic-to-equatorial rotation. The dust and unresolved stars
// are a seeded illustration around the real galactic plane.
function milkyWay() {
  let seed = 1987;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const layer: number[] = [];
  for (let i = 0; i < 18500; i++) {
    const l = rand() * Math.PI * 2;
    const b =
      (rand() + rand() + rand() - 1.5) * (0.29 + 0.08 * Math.sin(l * 5)) +
      0.035 * Math.sin(13 * l);
    if (Math.abs(b - 0.03 * Math.sin(22 * l)) < 0.018 && rand() < 0.8) continue;
    const x = Math.cos(b) * Math.cos(l),
      y = Math.cos(b) * Math.sin(l),
      z = Math.sin(b);
    const ra = Math.atan2(
      -0.873437 * x - 0.44483 * y - 0.198076 * z,
      -0.054876 * x + 0.494109 * y - 0.867666 * z,
    );
    const dec = Math.asin(-0.483835 * x + 0.746982 * y + 0.455984 * z);
    layer.push(ra / rad, dec / rad, i < 1800 ? -1 : 6 + rand());
  }
  return layer;
}
function haze(color: string) {
  const c = document.createElement("canvas");
  c.height = c.width = 96;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  }
  return c;
}

/** The canvas spans the navigation rails, independently of the prompt hit areas. */
export function nightSky(stage: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.id = "caelum-sky";
  canvas.setAttribute("aria-hidden", "true");
  el("viewport").prepend(canvas);
  const stars = stage.dataset.stars!.trim().split(/[,\n]/).map(Number);
  const dust = milkyWay(),
    data = dust.concat(stars);
  const ctx = canvas.getContext("2d");
  const clouds = [haze("#7b90d9"), haze("#ac8ccc"), haze("#f1cbb2")];
  // The broad dust glows have very little high-frequency detail. Blend
  // them at low resolution, keeping stars and their small halos sharp.
  const mist = document.createElement("canvas").getContext("2d");
  const dustEnd = dust.findIndex((v, i) => i % 3 === 2 && v >= 0);
  const glows = Math.floor(dustEnd / 3);
  let sky: Direction[] = [],
    q = home,
    radius = 1,
    cx = 0,
    cy = 0;
  function render(rotation: Rotation, r: number, x: number, y: number) {
    q = rotation;
    radius = r;
    cx = x;
    cy = y;
    if (!ctx || document.hidden) return;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height || !sky.length) return;
    const scale = Math.min(
      devicePixelRatio,
      2,
      Math.sqrt(2400000 / (width * height)),
    );
    if (
      canvas.width !== Math.floor(width * scale) ||
      canvas.height !== Math.floor(height * scale)
    ) {
      canvas.width = Math.floor(width * scale);
      canvas.height = Math.floor(height * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    if (mist) {
      const ratio = Math.min(1 / 5, 320 / Math.max(width, height));
      const mw = Math.ceil(width * ratio),
        mh = Math.ceil(height * ratio);
      if (mist.canvas.width !== mw || mist.canvas.height !== mh) {
        mist.canvas.width = mw;
        mist.canvas.height = mh;
      }
      mist.setTransform(mw / width, 0, 0, mh / height, 0, 0);
      mist.clearRect(0, 0, width, height);
      mist.globalCompositeOperation = "lighter";
      for (let i = 0; i < glows; i++) {
        const p = sky[i]!;
        if (p[2] <= 0) continue;
        const point = projectDirection(p, q, r);
        const px = x + point.x,
          py = y + point.y;
        const size = r * (0.024 + 0.018 * (i % 7));
        if (px < -size || px > width + size || py < -size || py > height + size)
          continue;
        mist.globalAlpha = Math.min(1, p[2] * 5) * 0.052;
        mist.drawImage(
          clouds[i % 5 === 0 ? 2 : i % 2]!,
          px - size,
          py - size,
          2 * size,
          2 * size,
        );
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(mist.canvas, 0, 0, width, height);
    }
    for (let i = glows; i < sky.length; i++) {
      const p = sky[i]!;
      if (p[2] <= 0) continue;
      const point = projectDirection(p, q, r);
      const px = x + point.x,
        py = y + point.y;
      if (px < -100 || px > width + 100 || py < -100 || py > height + 100)
        continue;
      const mag = data[i * 3 + 2]!,
        extinction = Math.min(1, p[2] * 5);
      const l = Math.min(1, (7.2 - mag) / 7),
        size = 0.52 + 2.6 * l * l;
      ctx.globalAlpha = extinction * (0.17 + 0.81 * l);
      ctx.fillStyle = i % 5 === 0 ? "#ffdec4" : "#dae4ff";
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
      if (l > 0.55) {
        ctx.globalAlpha = 0.34 * l * extinction;
        ctx.drawImage(
          clouds[i % 5 === 0 ? 2 : 0]!,
          px - size * 4,
          py - size * 4,
          size * 8,
          size * 8,
        );
      }
    }
  }
  const paint = () => {
    if (document.hidden) return;
    const meridian = sidereal(Date.now(), place.lon);
    sky = [];
    for (let i = 0; i < data.length; i += 3)
      sky.push(horizontal(place.lat, meridian, data[i]!, data[i + 1]!));
    render(q, radius, cx, cy);
  };
  const observer = new ResizeObserver(() => render(q, radius, cx, cy));
  observer.observe(canvas);
  paint();
  const timer = window.setInterval(paint, 60000);
  document.addEventListener("visibilitychange", paint);
  const settings = el("sky-settings") as HTMLDialogElement;
  const lat = field("sky-lat");
  const lon = field("sky-lon");
  const status = el("location-status");
  const locate = button("locate-sky");
  let request = 0;
  function update() {
    lat.value = String(place.lat);
    lon.value = String(place.lon);
    status.textContent = `${place === illustrative ? "Default sky" : "Current sky"}: ${place.lat}°, ${place.lon}°`;
  }
  function cancel() {
    request++;
    locate.disabled = false;
  }
  function apply(next: Place) {
    cancel();
    place = next;
    update();
    paint();
  }
  button("sky-location").onclick = () => {
    update();
    settings.showModal();
  };
  button("close-settings").onclick = () => settings.close();
  settings.onclose = cancel;
  lat.oninput = lon.oninput = () => {
    cancel();
    status.textContent = "";
  };
  settings.querySelector<HTMLButtonElement>("[data-default]")!.onclick = () =>
    apply(illustrative);
  button("apply-sky").onclick = () => {
    if (!lat.reportValidity() || !lon.reportValidity()) return;
    apply({
      lat: Math.round(lat.valueAsNumber),
      lon: Math.round(lon.valueAsNumber),
    });
  };
  locate.onclick = () => {
    const token = ++request;
    locate.disabled = true;
    status.textContent = "Finding your sky…";
    function failed() {
      if (token !== request) return;
      cancel();
      status.textContent =
        "Location unavailable. Enter coordinates or keep the current sky.";
    }
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (token !== request || !settings.open || !stage.isConnected) return;
          apply({
            lat: Math.round(coords.latitude),
            lon: Math.round(coords.longitude),
          });
        },
        failed,
        { enableHighAccuracy: false, timeout: 10000 },
      );
    } catch {
      failed();
    }
  };
  return {
    render,
    destroy() {
      cancel();
      settings.close();
      observer.disconnect();
      document.removeEventListener("visibilitychange", paint);
      clearInterval(timer);
      canvas.remove();
    },
  };
}
