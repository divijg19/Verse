// Budget the foreground, stellar volume and cached sky together (RGBA8).
// This excludes textures and driver-owned copies.
export function surfaces(w: number, h: number, dpr: number, quality: number) {
  const scale = Math.min(dpr, 2, Math.sqrt(2400000 / (w * h))) * quality;
  const width = Math.max(1, Math.floor(w * scale)),
    height = Math.max(1, Math.floor(h * scale));
  return { width, height, bytes: width * height * 4 * 3 };
}

export function resolution() {
  let slow = 0,
    stable = 0,
    quality = 1;
  return {
    get quality() {
      return quality;
    },
    sample(dt: number, travel: boolean) {
      // Ignore restarts and gaps when the page was suspended.
      if (dt <= 0 || dt >= 200) {
        slow = stable = 0;
        return false;
      }
      stable = quality < 1 && !travel && dt < 38 ? stable + 1 : 0;
      slow = dt > 48 ? Math.min(8, slow + 1) : Math.max(0, slow - 1);
      if (slow >= 8 && quality > 0.65) quality *= 0.8;
      else if (stable >= 300) quality = Math.min(1, quality / 0.8);
      else return false;
      stable = slow = 0;
      return true;
    },
  };
}
