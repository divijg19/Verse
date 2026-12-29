import { clamp } from "./celestial";
import type { regionAt } from "./universe";

export type Level =
  "opening" | "field" | "galaxy" | "system" | "world" | "phenomenon" | "work";
export type Scene = {
  located?: number;
  level: Level;
  region: ReturnType<typeof regionAt>;
  system: number;
  index: number;
  turn: number;
  tilt: number;
  zoom: number;
  time: number;
};
export type Point = { x: number; y: number };
export type Flight = {
  start: number;
  duration: number;
  from: Point;
  out: boolean;
  previous: Scene;
  focus?: number;
};

export function progressAt(flight: Flight, now: number) {
  return clamp((now - flight.start) / flight.duration, 0, 1);
}
export function flight(
  previous: Scene,
  next: Scene,
  from: Point,
  out: boolean,
  focus: number | undefined,
  active: Flight | undefined,
  now: number,
): Flight {
  // Symmetric easing lets a reversal retrace only the distance already covered.
  const elapsed = active?.previous === next ? progressAt(active, now) : 1;
  const duration = next.level === previous.level ? 620 : out ? 900 : 1250;
  return {
    start: now - duration * (1 - elapsed),
    duration,
    from,
    out,
    previous,
    focus,
  };
}
