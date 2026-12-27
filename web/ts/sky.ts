import { button, el, field } from "./activity_tools";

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
export function project(
  lat: number,
  meridian: number,
  ra: number,
  dec: number,
) {
  const hour = (meridian - ra) * rad;
  const equator = Math.cos(dec * rad) * Math.cos(hour);
  const pole = Math.sin(dec * rad);
  const up = Math.sin(lat * rad) * pole + Math.cos(lat * rad) * equator;
  if (up < 0) return null;
  return {
    x: (Math.cos(dec * rad) * Math.sin(hour)) / (1 + up),
    y: (Math.sin(lat * rad) * equator - Math.cos(lat * rad) * pole) / (1 + up),
  };
}

function draw(canvas: HTMLCanvasElement, stars: number[]) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  const meridian = sidereal(Date.now(), place.lon);
  const radius = Math.hypot(width, height) / 2;
  for (let i = 0; i < stars.length; i += 3) {
    const point = project(place.lat, meridian, stars[i]!, stars[i + 1]!);
    if (!point) continue;
    const x = width / 2 + radius * point.x;
    const y = height / 2 + radius * point.y;
    if (x < 0 || x > width || y < 0 || y > height) continue;
    const brightness = Math.min(1, (6.6 - stars[i + 2]!) / 6);
    ctx.fillStyle = i % 5 === 0 ? "#ffe3cb" : "#d6ddff";
    ctx.globalAlpha = 0.18 + brightness * 0.8;
    ctx.beginPath();
    ctx.arc(x, y, 0.38 + brightness * brightness * 1.25, 0, Math.PI * 2);
    ctx.fill();
    if (brightness > 0.7) {
      ctx.globalAlpha = 0.08;
      ctx.beginPath();
      ctx.arc(x, y, brightness * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The canvas spans the navigation rails, independently of the prompt hit areas. */
export function nightSky(stage: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.id = "caelum-sky";
  canvas.setAttribute("aria-hidden", "true");
  el("viewport").prepend(canvas);
  const stars = stage.dataset.stars!.trim().split(/[,\n]/).map(Number);
  const paint = () => {
    if (!document.hidden) draw(canvas, stars);
  };
  const observer = new ResizeObserver(paint);
  observer.observe(canvas);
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
  return () => {
    cancel();
    settings.close();
    observer.disconnect();
    document.removeEventListener("visibilitychange", paint);
    clearInterval(timer);
    canvas.remove();
  };
}
