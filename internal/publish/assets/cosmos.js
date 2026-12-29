(() => {
  // web/ts/celestial.ts
  var clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  function gestures(surface, pan, zoom, tap, selector) {
    const pointers = new Map();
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
      zoom(
        Math.exp(-clamp(e.deltaY, -160, 160) * 0.0016),
        e.clientX,
        e.clientY,
      );
    };
  }
  function fullscreen(target, button) {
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

  // web/ts/galaxy.ts
  var tau = Math.PI * 2;
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  var rand = random(740);
  var grid = Float32Array.from({ length: 65536 }, rand);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const a = (j & 255) << 8,
      b = ((j + 1) & 255) << 8;
    const l = i & 255,
      r = (i + 1) & 255;
    const u = x - i,
      v = y - j;
    return (
      (grid[a + l] * (1 - u) + grid[a + r] * u) * (1 - v) +
      (grid[b + l] * (1 - u) + grid[b + r] * u) * v
    );
  }
  function clouds(x, y) {
    return (
      noise(x, y) * 0.45 +
      noise(x * 2.2, y * 2.2) * 0.26 +
      noise(x * 5, y * 5) * 0.16 +
      noise(x * 12, y * 12) * 0.09 +
      noise(x * 27, y * 27) * 0.04
    );
  }
  function layer(w, h = w) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d");
  }
  function glow(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function flare(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    glow(ctx, 0, 0, r * 10, color + "24");
    glow(ctx, 0, 0, r * 4, color + "aa");
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(tau / 4);
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, 0);
      ctx.lineTo(0, r * 6);
      ctx.lineTo(r * 0.32, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  async function filaments(size) {
    const ctx = layer(size),
      image = ctx.createImageData(size, size);
    const rng = random(138);
    let slice = performance.now();
    for (let j = 0; j < size; j++) {
      if (size > 256 && performance.now() - slice > 5) {
        await new Promise(requestAnimationFrame);
        slice = performance.now();
      }
      for (let i = 0; i < size; i++) {
        const x = i / size,
          y = j / size;
        const warp = clouds(x * 4, y * 4);
        const n = clouds(5 * x + warp, 5 * y + warp * 0.7);
        const fine = clouds(27 * x + 3 * n, 27 * y + 2 * warp);
        const strand = Math.abs(n - 0.5 + (fine - 0.5) * 0.23);
        const edge = Math.min(1, 9 * Math.min(x, y, 1 - x, 1 - y));
        const light =
          edge *
          (0.1 + 0.9 * warp) *
          (0.32 + fine) ** 3 *
          (0.5 + rng()) *
          (36 * Math.exp(-strand * 13) + 48 * Math.exp(-strand * 95));
        const k = (j * size + i) * 4;
        image.data[k] = light * (0.22 + warp * 0.83);
        image.data[k + 1] = light * 0.74;
        image.data[k + 2] = light * (1.68 - warp);
        image.data[k + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return ctx.canvas;
  }
  function sky(w, h) {
    const ctx = layer(w, h),
      rng = random(381);
    ctx.fillStyle = "#010208";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 90; i++) {
      const x = rng(),
        y = 0.84 - 0.68 * x + (rng() - 0.5) * 0.6;
      glow(
        ctx,
        x * w,
        y * h,
        Math.min(w, h) * (0.06 + rng() * 0.27),
        i % 2 ? "#5c353707" : "#2d69c709",
      );
    }
    for (let i = 0; i < (w * h) / 230; i++) {
      const x = rng() * w,
        y = rng() * h,
        s = rng() ** 6;
      ctx.globalAlpha = 0.12 + 0.67 * rng();
      if (s > 0.981)
        flare(ctx, x, y, 0.6 + rng(), i % 2 ? "#90bcff" : "#ffce9a");
      else {
        ctx.fillStyle = i % 4 ? "#bfd7ff" : "#ffdfbf";
        ctx.fillRect(x, y, 0.55 + s, 0.55 + s);
      }
    }
    return ctx.canvas;
  }
  async function spiral(size) {
    const ctx = layer(size),
      image = ctx.createImageData(size, size),
      d = image.data;
    const rng = random(274);
    let slice = performance.now();
    for (let j = 0; j < size; j++) {
      if (size > 384 && performance.now() - slice > 7) {
        await new Promise(requestAnimationFrame);
        slice = performance.now();
      }
      for (let i = 0; i < size; i++) {
        const x = (2 * i) / size - 1,
          y = (2 * j) / size - 1,
          r = Math.sqrt(x * x + y * y);
        if (r >= 1) continue;
        const a = Math.atan2(y, x) + Math.log(1 + r * 10) * 3.8;
        const u = r * Math.cos(a),
          v = r * Math.sin(a);
        const n = clouds(11 * u, 11 * v) * 0.63 + clouds(21 * x, 21 * y) * 0.37,
          fine = noise(x * 250, y * 250);
        const wave = Math.cos(2 * a + 4 * n + Math.sin(a * 3) * 0.32);
        const arms =
          (0.5 + 0.5 * wave) ** 3 +
          0.26 * (0.5 + 0.5 * Math.sin(4 * a + 6 * n)) ** 3;
        const dust = Math.max(0, (n - 0.32) * 3.4) ** 2 * (0.55 + fine);
        const fade = (1 - r) ** 2;
        const blue =
          (0.42 + arms * 1.65) * dust * fade * (1 - Math.exp(-5 * r));
        const core = (1.6 + 1.7 * n) * Math.exp(-8 * r) * (0.15 + dust * 0.7);
        const rose = Math.max(0, noise(x * 28, y * 28) - 0.63) * blue;
        const k = 4 * (j * size + i);
        d[k] = blue * 97 + core * 246 + rose * 710;
        d[k + 1] = blue * 158 + core * 158 + rose * 63;
        d[k + 2] = blue * 234 + core * 78 + rose * 310;
        d[k + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(size / 2, size / 2);
    for (let i = 0; i < size * 64; i++) {
      if (size > 384 && i % 512 === 0 && performance.now() - slice > 5) {
        await new Promise(requestAnimationFrame);
        slice = performance.now();
      }
      const r = rng() ** 1.4 * 0.94;
      const a =
        (i % 2) * Math.PI -
        1 -
        Math.log(1 + 10 * r) * 3.8 +
        (rng() + rng() + rng() - 1.5) * (i % 3 ? 1.1 : 6);
      const x = (r * Math.cos(a) * size) / 2,
        y = (r * Math.sin(a) * size) / 2;
      const s = (0.4 + rng() ** 9 * 1.45) * Math.min(1, Math.sqrt(size / 950));
      ctx.globalAlpha = (1 - r) * rng();
      ctx.fillStyle = i % 5 === 0 || r < 0.23 ? "#ffce9a" : "#a8ceff";
      ctx.fillRect(x, y, s, s);
      if (i % 310 === 0)
        glow(ctx, x, y, 3 + rng() * 13, i % 3 ? "#649dff99" : "#ff83b499");
    }
    ctx.globalAlpha = 1;
    glow(ctx, 0, 0, size * 0.15, "#ffa66099");
    glow(ctx, 0, 0, size * 0.048, "#ffdbad");
    return ctx.canvas;
  }
  function* terrainMap(kind, color, seed, size) {
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const columns = size <= 128 ? 256 : size <= 320 ? 512 : 1024;
    const pixels = new Uint8ClampedArray(size * columns * 4);
    const rng = random(seed);
    const frequency = 3.5 + rng() * 3,
      bands = 33 + rng() * 48;
    const warm = (rng() - 0.5) * 0.38;
    const storm = rng() * 2 - 1,
      latitude = rng() * 0.8 - 0.4;
    const giant = kind % 3 === 1;
    const sin = new Float32Array(columns),
      cos = new Float32Array(columns);
    for (let i = 0; i < columns; i++) {
      sin[i] = Math.sin((i * tau) / columns);
      cos[i] = Math.cos((i * tau) / columns);
    }
    const red = rgb[0] * (1 + warm),
      green = rgb[1],
      blue = rgb[2] * (1 - warm);
    let start = performance.now();
    for (let j = 0; j < size; j++) {
      if (size > 128 && performance.now() - start > 5) {
        yield;
        start = performance.now();
      }
      const y = (2 * j) / size - 1,
        radius = Math.sqrt(1 - y * y);
      for (let i = 0; i < columns; i++) {
        const u = sin[i] * radius,
          v = cos[i] * radius;
        const n = clouds(
          u * frequency + (seed & 65535) / 256,
          y * frequency + v * 2 + (seed >>> 16) / 256,
        );
        const rock = clouds(36 * u + v * 17, 43 * y + n * 6);
        const ridge = Math.abs(0.5 - n * 0.65 - rock * 0.35);
        const k = (j * columns + i) * 4;
        let value = 0.12 + n * 0.8 + rock * 0.66,
          cloud = Math.max(0, rock - 0.66) * 240;
        if (giant) {
          const dx = i / columns - storm;
          const d = (dx - Math.round(dx)) ** 2 * 120 + (y - latitude) ** 2 * 74;
          const a = y * bands + n * 5 + rock * 2 + 5 / (1 + d * 5);
          value =
            0.72 + 0.24 * Math.sin(a) + 0.09 * Math.sin(a * 3.2) + 0.28 * rock;
          cloud += Math.max(0, 0.52 - d) * 95;
        } else if (kind === 0) {
          value *= 0.55;
          const heat = Math.max(0, 1 - ridge * 39);
          pixels[k] = red * value + heat * 250;
          pixels[k + 1] = green * value + heat * 120;
          pixels[k + 2] = blue * value + heat * 22;
          pixels[k + 3] = heat * 255;
          continue;
        } else if (kind === 3 || kind === 8) {
          const water = n < (kind === 3 ? 0.57 : 0.47);
          const ice = Math.max(0, Math.abs(y) + rock * 0.25 - 0.91) * 980;
          const mist = Math.max(0, rock + n * 0.23 - 0.67) * 650 + ice;
          pixels[k] = (water ? 18 : 120) * value + mist;
          pixels[k + 1] = (water ? 86 : 151) * value + mist;
          pixels[k + 2] = (water ? 153 : 85) * value + mist;
          continue;
        } else if (kind === 5)
          value += 0.12 - Math.max(0, 1 - ridge * 70) * 0.48;
        else if (kind === 2) value += 0.08 * Math.sin(160 * n + rock * 14);
        else value += 0.22 * (rock - 0.5);
        pixels[k] = red * value + cloud;
        pixels[k + 1] = green * value + cloud;
        pixels[k + 2] = blue * value + cloud;
      }
    }
    return { size, columns, pixels };
  }
  function projection(size, columns) {
    const longitude = new Uint16Array(size * size);
    const light = new Uint16Array(size * size),
      rim = new Uint8ClampedArray(size * size);
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const x = (2 * i) / size - 1,
          y = (2 * j) / size - 1,
          z2 = 1 - x * x - y * y;
        if (z2 < 0) continue;
        const z = Math.sqrt(z2),
          k = j * size + i;
        longitude[k] = Math.round((1 + Math.atan2(x, z) / tau) * columns);
        const sun = Math.max(0, z * 0.28 - x * 0.86 - y * 0.43);
        light[k] = Math.round(255 * (0.035 + sun ** 0.7));
        rim[k] = (1 - z) ** 3 * (0.12 + sun) * 215;
      }
    }
    return { size, longitude, light, rim };
  }
  var projections = [];
  function canvasSphere({ size, columns, pixels }) {
    const slot = size <= 128 ? 0 : 1;
    if (projections[slot]?.size !== size)
      projections[slot] = projection(size, columns);
    const { longitude, light, rim } = projections[slot];
    const ctx = layer(size),
      image = ctx.createImageData(size, size);
    let last = NaN;
    return (phase) => {
      const shift = Math.round((phase * columns) / tau);
      if (last === shift) return ctx.canvas;
      last = shift;
      const dst = image.data;
      for (let j = 0, k = 0; j < size; j++)
        for (let i = 0; i < size; i++, k++) {
          if (!light[k]) continue;
          const p =
            (j * columns + ((longitude[k] + shift) & (columns - 1))) * 4;
          const l = Math.max(light[k], pixels[p + 3]) / 255,
            edge = rim[k];
          dst[k * 4] = pixels[p] * l + edge * 0.64 + 3;
          dst[k * 4 + 1] = pixels[p + 1] * l + edge * 0.87 + 6;
          dst[k * 4 + 2] = pixels[p + 2] * l + edge + 9;
          dst[k * 4 + 3] = 255;
        }
      ctx.putImageData(image, 0, 0);
      return ctx.canvas;
    };
  }
  function world(kind, color, seed, size) {
    const preview = terrainMap(kind, color, seed, 128).next();
    if (!preview.done) throw new Error("Incomplete world preview");
    const detail = terrainMap(kind, color, seed, size);
    let fallback;
    return {
      surface: preview.value,
      texture(phase) {
        fallback ??= canvasSphere(this.surface);
        return fallback(phase);
      },
      ready: false,
      refine() {
        if (this.ready) return;
        const step = detail.next();
        if (step.done) {
          fallback = undefined;
          this.surface = step.value;
          this.ready = true;
        }
      },
    };
  }

  // web/ts/cosmos-navigation.ts
  function progressAt(flight, now) {
    return clamp((now - flight.start) / flight.duration, 0, 1);
  }
  function flight(previous, next, from, out, focus, active, now) {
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

  // web/ts/cosmos-renderer.ts
  function surfaces(w, h, dpr, quality) {
    const scale = Math.min(dpr, 2, Math.sqrt(2400000 / (w * h))) * quality;
    const width = Math.max(1, Math.floor(w * scale)),
      height = Math.max(1, Math.floor(h * scale));
    return { width, height, bytes: width * height * 4 * 3 };
  }
  function resolution() {
    let slow = 0,
      stable = 0,
      quality = 1;
    return {
      get quality() {
        return quality;
      },
      sample(dt, travel) {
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

  // web/ts/phenomena.ts
  var tau2 = Math.PI * 2;
  function plume(seed, pulsar) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 512;
    const ctx = canvas.getContext("2d"),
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
  function* nebula(seed, type) {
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
    const ctx = canvas.getContext("2d"),
      rng = random(seed);
    const lobes = type === "Stellar nursery" ? 5 : dark ? 3 : 2 + (seed % 3);
    const offset = rng() * tau2;
    const twist = 0.12 + 0.27 * rng();
    ctx.translate(480, 480);
    ctx.globalCompositeOperation = "lighter";
    const aspect = cluster ? 0.68 + rng() * 0.32 : 1;
    for (let i = 0; i < (cluster ? 15000 : 9000); i++) {
      if (!cluster && i > 0 && i <= 1700 && i % 200 === 0) yield canvas;
      const a = rng() * tau2;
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
        glow(ctx, x, y, 5 + 49 * rng(), tones[i % 3 ? 0 : 1]);
      } else {
        ctx.fillStyle = i % 3 ? "#9fcaff" : "#ffd29a";
        ctx.globalAlpha = cluster ? rng() * 0.8 : 0.12;
        const s = 0.4 + rng() ** 6 * 1.7;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.globalAlpha = 1;
    if (!cluster) {
      const warm = type === "Stellar nursery" || type === "Supernova remnant";
      for (let i = 0; i < 76; i++) {
        if (i % 16 === 0) yield canvas;
        const a = offset + rng() * tau2;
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
        const angle = offset + tau2 * rng(),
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
  function sun(ctx, r, color, phase) {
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
    ctx.arc(0, 0, r, 0, tau2);
    ctx.fill();
    ctx.rotate(phase);
    const rng = random(42);
    for (let i = 0; i < 200; i++) {
      ctx.rotate(tau2 / 200);
      ctx.fillStyle = color + "4a";
      ctx.fillRect(r * 0.96, -0.4, r * (0.1 + rng() ** 5 * 0.75), 0.9);
    }
    ctx.restore();
  }
  function singularity(seed, r = 128) {
    function surface(height) {
      const canvas = document.createElement("canvas");
      canvas.width = 8 * r;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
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
      ctx.ellipse(0, 0, orbit, orbit * 0.12, 0, Math.PI, tau2);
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
        tau2,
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
    ctx.arc(0, 0, r, 0, tau2);
    ctx.fill();
    ctx.stroke();
    ctx = front;
    ctx.globalCompositeOperation = "lighter";
    const lights = [];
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
    glow(spark.getContext("2d"), 24, 24, 24, cool);
    return (out, radius, phase, tilt) => {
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
  function ringTexture(color, seed) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 192;
    const ctx = canvas.getContext("2d");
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
  function globe(ctx, texture, r, rings, color, phase, tilt, moons, seed) {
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
      ctx.arc(0, 0, r, 0, tau2);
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
        ctx.arc(x, y, radius, 0, tau2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // web/ts/stardust.ts
  var vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 tint;
layout(location=2) in float magnitude;
uniform vec2 size,origin;
uniform float radius,pitch,turn,roll,zoom,exposure,time;
out vec3 flux;
mat2 rotation(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  vec3 p=position;
  p.xy=rotation(turn+time*.001/(.2+length(p.xy)))*p.xy;
  p.yz=rotation(pitch)*p.yz;
  float distanceToCamera=1.-p.z*min(zoom*.28,1.8);
  float perspective=1./max(.06,distanceToCamera);
  vec2 pixel=origin+rotation(roll)*p.xy*radius*perspective;
  gl_Position=vec4((pixel/size*2.-1.)*vec2(1,-1),distanceToCamera<.06?2.:0.,1.);
  float diameter=magnitude*sqrt(zoom)*perspective;
  gl_PointSize=clamp(diameter,1.,18.);
  flux=tint*exposure*min(1.,diameter*diameter)*smoothstep(.06,.26,distanceToCamera);
}`;
  var fragment = `#version 300 es
precision highp float;
in vec3 flux;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  color=vec4(flux*(exp(-6.*d)+.07*exp(-2.*d)),1.);
}`;
  function stardust(canvas, count) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    if (!gl) return;
    const program = gl.createProgram(),
      buffer = gl.createBuffer();
    const dispose = () => {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
    if (!program || !buffer) return dispose();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      if (!shader) {
        dispose();
        return;
      }
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(program));
      dispose();
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const data = new Float32Array(count * 7);
    const populate = (galaxy) => {
      const elliptical =
        galaxy.shape === "Elliptical" || galaxy.shape === "Lenticular";
      const irregular =
        galaxy.shape === "Irregular" || galaxy.shape === "Dwarf";
      const rand = random(71 + galaxy.seed);
      for (let i = 0; i < count; i++) {
        const halo = i % 13 === 0,
          bulge = i % 5 === 0;
        const r = halo
          ? 1.55 * rand()
          : bulge
            ? rand() ** 2 * 0.24
            : rand() ** 1.25;
        const width =
          elliptical || halo || bulge
            ? 6.28
            : irregular
              ? 2.5
              : 0.16 + 0.45 * rand();
        const angle =
          Math.PI * (i % 2) -
          1 -
          Math.log(1 + 10 * r) * 3.8 +
          width * (rand() + rand() + rand() - 1.5);
        const z =
          (rand() + rand() + rand() - 1.5) *
          (halo ? 0.78 : bulge ? 0.18 : elliptical ? 0.57 : 0.04);
        const warm = bulge || rand() < (elliptical ? 0.82 : 0.24),
          pink = !warm && rand() < 0.09;
        const s = rand() ** 6;
        const k = i * 7;
        data[k] = r * Math.cos(angle);
        data[k + 1] =
          r *
          Math.sin(angle) *
          (galaxy.shape === "Barred spiral" && r < 0.26 ? 0.35 : 1);
        data[k + 2] = z;
        data[k + 3] = warm || pink ? 1 : 0.49;
        data[k + 4] = warm ? 0.73 : pink ? 0.36 : 0.69;
        data[k + 5] = warm ? 0.4 : pink ? 0.58 : 1;
        data[k + 6] = 0.55 + s * 2.6 + (i % 733 === 0 ? 5 : 0);
      }
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    };
    for (let i = 0; i < 3; i++) {
      gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
      gl.enableVertexAttribArray(i);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const loc = (name) => gl.getUniformLocation(program, name);
    const size = loc("size"),
      origin = loc("origin");
    const values = [
      "radius",
      "pitch",
      "turn",
      "roll",
      "zoom",
      "exposure",
      "time",
    ].map(loc);
    return {
      dispose,
      populate,
      draw(w, h, x, y, r, pitch, turn, roll, zoom, exposure, time) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (exposure <= 0) return;
        gl.uniform2f(size, w, h);
        gl.uniform2f(origin, x, y);
        [r, pitch, turn, roll, zoom, exposure, time].forEach((v, i) =>
          gl.uniform1f(values[i], v),
        );
        gl.drawArrays(gl.POINTS, 0, count);
      },
    };
  }

  // web/ts/planet-gpu.ts
  var shader = `
@group(0) @binding(0) var terrain: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var<uniform> turn: f32;

struct Vertex {
  @builtin(position) pos: vec4f,
  @location(0) xy: vec2f,
}
@vertex fn vertex(@builtin(vertex_index) i: u32) -> Vertex {
  let p = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[i];
  return Vertex(vec4f(p,0,1),p*vec2f(1,-1));
}
@fragment fn fragment(v: Vertex) -> @location(0) vec4f {
  let p=v.xy;
  let d=dot(p,p);
  if(d>=1.) {discard;}
  let z=sqrt(1.-d);
  let uv=vec2f(atan2(p.x,z)/6.2831853+turn, p.y*.5+.5);
  let surface=textureSampleLevel(terrain,linear,uv,0.);
  let sun=max(0.,dot(vec3f(p,z),vec3f(-.86,-.43,.28)));
  let light=max(surface.a,.035+pow(sun,.7));
  let edge=pow(1.-z,3.)*(.12+sun);
  let sky=vec3f(.54,.73,.84)*edge+vec3f(.012,.024,.035);
  return vec4f(surface.rgb*light+sky,1.);
}`;
  async function planetGPU(lost) {
    if (!navigator.gpu) return;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgpu");
    if (!context) return;
    const adapter = await navigator.gpu.requestAdapter({
      powerPreference: "low-power",
    });
    if (!adapter || adapter.info?.isFallbackAdapter) return;
    const device = await adapter.requestDevice();
    try {
      let clear = function () {
          texture?.destroy();
          group = undefined;
          surface = texture = undefined;
        },
        dispose = function () {
          if (disposed) return;
          disposed = true;
          clear();
          context.unconfigure();
          device.destroy();
        },
        fail = function () {
          if (disposed) return;
          dispose();
          lost();
        };
      const format = navigator.gpu.getPreferredCanvasFormat();
      const module = device.createShaderModule({ code: shader });
      const pipeline = await device.createRenderPipelineAsync({
        layout: "auto",
        vertex: { module, entryPoint: "vertex" },
        fragment: { module, entryPoint: "fragment", targets: [{ format }] },
      });
      context.configure({ device, format, alphaMode: "premultiplied" });
      const uniform = device.createBuffer({
        size: 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const sampler = device.createSampler({
        addressModeU: "repeat",
        minFilter: "linear",
        magFilter: "linear",
      });
      const rotation = new Float32Array(1);
      let surface, texture, group;
      let disposed = false;
      device.lost.then(fail);
      device.onuncapturederror = fail;
      return {
        dispose,
        clear,
        draw(map, phase) {
          if (disposed) return;
          try {
            if (map !== surface) {
              clear();
              surface = map;
              if (canvas.width !== map.size)
                canvas.width = canvas.height = map.size;
              const size = { width: map.columns, height: map.size };
              texture = device.createTexture({
                size,
                format: "rgba8unorm",
                usage:
                  GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
              });
              device.queue.writeTexture(
                { texture },
                map.pixels,
                { bytesPerRow: map.columns * 4 },
                size,
              );
              group = device.createBindGroup({
                layout: pipeline.getBindGroupLayout(0),
                entries: [
                  { binding: 0, resource: texture.createView() },
                  { binding: 1, resource: sampler },
                  { binding: 2, resource: { buffer: uniform } },
                ],
              });
            }
            rotation[0] = (phase / (2 * Math.PI)) % 1;
            device.queue.writeBuffer(uniform, 0, rotation);
            const encoder = device.createCommandEncoder();
            const pass = encoder.beginRenderPass({
              colorAttachments: [
                {
                  view: context.getCurrentTexture().createView(),
                  loadOp: "clear",
                  storeOp: "store",
                  clearValue: [0, 0, 0, 0],
                },
              ],
            });
            pass.setPipeline(pipeline);
            pass.setBindGroup(0, group);
            pass.draw(3);
            pass.end();
            device.queue.submit([encoder.finish()]);
            return canvas;
          } catch {
            fail();
            return;
          }
        },
      };
    } catch {
      device.destroy();
      return;
    }
  }

  // web/ts/universe.ts
  function seedOf(address) {
    let n = 2166136261;
    for (let i = 0; i < address.length; i++)
      n = Math.imul(n ^ address.charCodeAt(i), 16777619);
    n = Math.imul(n ^ (n >>> 16), 2146121005);
    n = Math.imul(n ^ (n >>> 15), 2221713035);
    return (n ^ (n >>> 16)) >>> 0;
  }
  var tau3 = 2 * Math.PI;
  var pick = (rng, values) => values[Math.floor(rng() * values.length)];
  var shapes = [
    "Spiral",
    "Interacting",
    "Elliptical",
    "Barred spiral",
    "Irregular",
    "Lenticular",
    "Dwarf",
  ];
  var local = [
    {
      x: -0.26,
      y: 0.14,
      z: 3.12,
      roll: -0.54,
      r: 0.18,
      pitch: 1.05,
      name: "V–01",
    },
    {
      x: 0.22,
      y: -0.17,
      z: 3.28,
      roll: 0.76,
      r: 0.14,
      pitch: 0.55,
      name: "V–17",
    },
    {
      x: 0.21,
      y: 0.14,
      z: 4.25,
      roll: -1.12,
      r: 0.085,
      pitch: 0.85,
      name: "V–36",
    },
  ];
  var catalogue = [
    [0, "#847bff", "3333"],
    [1, "#ff8464", "1245"],
    [2, "#ffc079", "6222"],
    [4, "#4ddbad", "2451"],
    [5, "#ff8dbe", "3432"],
    [3, "#ffac56", "4233"],
    [6, "#96d6ff", "1623"],
    [0, "#ec668f", "2514"],
    [5, "#7eb9ff", "5124"],
    [1, "#c897ff", "3225"],
    [4, "#ffa08d", "4413"],
    [2, "#efbd91", "2631"],
    [3, "#84e4d2", "2244"],
    [6, "#ef70cd", "3324"],
    [0, "#6eafff", "5241"],
    [2, "#ff9771", "1353"],
    [5, "#a79be7", "2433"],
    [1, "#59cee6", "4125"],
    [3, "#ff82a6", "3216"],
    [4, "#c2a3ff", "5331"],
    [6, "#ffbd76", "3522"],
    [0, "#70ffe2", "4341"],
    [4, "#88b8ff", "2154"],
    [3, "#c485ff", "3144"],
    [2, "#efe0b2", "4233"],
  ];
  function sector(col, row) {
    const key = `${col}:${row}`;
    const count = 5;
    const rng = random(seedOf("position/" + key));
    const entries = [];
    for (let i = 0; i < count; i++) {
      let x = 0,
        y = 0,
        best = -1;
      for (let j = 0; j < 24; j++) {
        const u = col + (rng() - 0.5) * (i < 3 ? 0.58 : 0.84);
        const v = row + (rng() - 0.5) * (i < 3 ? 0.36 : 0.54);
        if (j > 0 && v - row < -0.16 && Math.abs(u - col) > 0.29) continue;
        let distance = Infinity;
        for (const g of entries)
          distance = Math.min(distance, (g.x - u) ** 2 + (g.y - v) ** 2);
        if (distance > best) {
          x = u;
          y = v;
          best = distance;
        }
      }
      entries.push(createGalaxy(col, row, i, x, y));
    }
    return entries;
  }
  function createGalaxy(col, row, slot, x, y) {
    const group = (((col + (slot % 2 ? 2 : -2) * row) % 5) + 5) % 5;
    const design = group * 5 + slot;
    const [morphology, accent] = catalogue[design];
    const address = `${col}:${row}:${slot}`,
      seed = seedOf(`galaxy/${design}`),
      rng = random(seed);
    const home = local[design];
    const shape = shapes[morphology];
    const major = slot < 3;
    return {
      address,
      design,
      accent,
      seed,
      shape,
      major,
      x: col === 0 && row === 0 && home ? home.x : x,
      y: col === 0 && row === 0 && home ? home.y : y,
      z: home?.z ?? (major ? 2.8 : 4) + rng() * 2,
      roll: home?.roll ?? tau3 * rng(),
      pitch: home?.pitch ?? 0.26 + rng() * 1.14,
      r: major ? (home?.r ?? 0.11 + 0.075 * rng()) : 0.046 + 0.03 * rng(),
      name: home?.name ?? `V–${40 + design}`,
    };
  }
  function galaxyAt(col, row, slot) {
    return sector(col, row)[slot];
  }
  function starMap() {
    const cells = new Map();
    let column = NaN,
      row = NaN,
      nearby = [];
    return (x, y) => {
      const cx = Math.round(x),
        cy = Math.round(y);
      if (cx === column && cy === row) return nearby;
      column = cx;
      row = cy;
      const keep = new Set();
      nearby = [];
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const i = cx + dx,
            j = cy + dy;
          const key = `${i}:${j}`;
          keep.add(key);
          let galaxies = cells.get(key);
          if (!galaxies) {
            galaxies = sector(i, j);
            cells.set(key, galaxies);
          }
          nearby.push(...galaxies);
        }
      for (const key of cells.keys()) if (!keep.has(key)) cells.delete(key);
      return nearby;
    };
  }
  var materials = [
    ["Volcanic world", "#be4923"],
    ["Gas giant", "#edbd78"],
    ["Desert world", "#c0784e"],
    ["Ocean world", "#287eab"],
    ["Ice giant", "#89cbdf"],
    ["Frozen world", "#a4d6ff"],
    ["Rocky world", "#ae8b81"],
    ["Gas giant", "#b27d99"],
    ["Terrestrial world", "#729c87"],
  ];
  function planet(seed, orbit = 0.5, material) {
    const rng = random(seed);
    const kind =
      material ??
      pick(
        rng,
        orbit < 0.3 ? [0, 2, 6] : orbit > 0.7 ? [1, 4, 5, 7] : [1, 2, 3, 6, 8],
      );
    const [type, color] = materials[kind];
    const giant = kind % 3 === 1;
    const ringed = rng() < (giant ? 0.62 : 0.07);
    return {
      seed,
      kind,
      color,
      ringed,
      type,
      moons: Math.floor(rng() * (giant ? 4 : 3)),
      size: (giant ? 13 : 8) + rng() * 3,
    };
  }
  var stars = [
    ["Red dwarf", "#ff935e", 0.034],
    ["Amber dwarf", "#ffbf75", 0.049],
    ["Yellow dwarf", "#ffe2a8", 0.054],
    ["Blue giant", "#96ceff", 0.073],
    ["White dwarf", "#e1edff", 0.026],
    ["Red giant", "#ff744f", 0.085],
  ];
  var phenomena = [
    "Nebula",
    "Star cluster",
    "Reflection nebula",
    "Planetary nebula",
    "Stellar nursery",
    "Supernova remnant",
    "Black hole",
    "Pulsar",
    "Comet",
    "Dark nebula",
    "Rogue planet",
  ];
  var opening = [0, 3, 1, 2, 8, 4, 6, 7, 5];
  function regionAt(galaxy, number) {
    if (number !== 0 && number !== 1)
      throw new RangeError("Unknown stellar region");
    const keyBase = galaxy.design === 0 ? "0:0:0" : `galaxy/${galaxy.design}`;
    const seed = seedOf(`${keyBase}/region/${number}`);
    const home = galaxy.design === 0 && number === 0;
    const split = galaxy.design % 4 === 0 ? 3 : 2;
    const systems = Array.from(
      { length: number === 0 ? split : 4 - split },
      (_, i) => {
        const key = `${keyBase}/${number}/${i}`;
        const source = random(seedOf(key));
        const star = pick(
          source,
          galaxy.shape === "Elliptical"
            ? [0, 0, 1, 2, 4, 5]
            : [0, 0, 0, 1, 1, 2, 3, 4, 5],
        );
        const [type, color, radius] = stars[star];
        const count = Number(catalogue[galaxy.design][2][number * split + i]);
        const used = new Set();
        const worlds = Array.from({ length: count }, (_, j) => {
          const seed = seedOf(`${key}/${j}`);
          const orbit = (j + 0.5) / count;
          let body = planet(seed, orbit, home ? opening[i * 3 + j] : undefined);
          for (let n = 1; !home && n <= 6 && used.has(body.kind); n++)
            body = planet(seedOf(`${key}/${j}/${n}`), orbit);
          used.add(body.kind);
          return body;
        });
        return {
          type,
          color,
          radius,
          worlds,
          binary: home ? i === 1 : source() < 0.32,
          belt: source() < 0.52,
          phase: source() * tau3,
        };
      },
    );
    const pool = [
      "Nebula",
      "Star cluster",
      "Reflection nebula",
      "Stellar nursery",
      "Comet",
      "Planetary nebula",
      "Dark nebula",
      "Rogue planet",
    ];
    const rng = random(seedOf(`${keyBase}/sights`));
    const all =
      galaxy.design === 0
        ? ["Black hole", "Nebula", "Star cluster", "Comet", "Rogue planet"]
        : [];
    if (galaxy.design % 4 !== 0)
      all.push(
        ["Black hole", "Pulsar", "Supernova remnant"][galaxy.design % 3],
      );
    while (all.length < 5)
      all.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    const boundary = galaxy.design % 2 === 0 ? 3 : 2;
    const sights = number === 0 ? all.slice(0, boundary) : all.slice(boundary);
    return { galaxy, number, seed, systems, sights };
  }
  function identity(id) {
    const seed = seedOf(`work/${id}`),
      rng = random(seed);
    const span = rng() < 0.5 ? 0 : Math.floor(1 + rng() ** 3 * 64);
    const col = Math.round((rng() * 2 - 1) * span),
      row = Math.round((rng() * 2 - 1) * span);
    const slot = Math.floor(rng() * (span ? 5 : 3));
    const address = `${col}:${row}:${slot}`;
    const body = planet(seed, rng());
    const type = pick(rng, [
      "Star",
      "Binary",
      "Spiral galaxy",
      "Ringed planet",
      "World",
      ...phenomena,
    ]);
    const color = pick(rng, stars)[1];
    return {
      seed,
      type,
      address,
      col,
      row,
      slot,
      body,
      color,
      angle: rng() * tau3,
      radius: 0.21 + 0.49 * rng(),
      phase: rng() * tau3,
    };
  }
  function workGroups(indices, works, located) {
    const groups = [];
    const point = (i) => {
      const { angle, radius } = works[i];
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    };
    const centres = [];
    for (const i of indices) {
      if (i === located) continue;
      const p = point(i);
      let nearest = 0,
        distance = Infinity;
      centres.forEach((centre, j) => {
        const d = (p.x - centre.x) ** 2 + (p.y - centre.y) ** 2;
        if (d < distance) {
          nearest = j;
          distance = d;
        }
      });
      if (groups.length >= 10 || (indices.length > 10 && distance < 0.2 ** 2))
        groups[nearest].push(i);
      else {
        groups.push([i]);
        centres.push(p);
      }
    }
    if (located !== undefined && indices.includes(located))
      groups.unshift([located]);
    return groups;
  }

  // web/ts/cosmos.ts
  var tau4 = Math.PI * 2;
  var initial = {
    level: "opening",
    region: regionAt(galaxyAt(0, 0, 0), 0),
    system: 0,
    index: 0,
    turn: 0,
    tilt: 0,
    zoom: 1,
    time: 0,
  };
  var root = document.querySelector("main");
  var canvas = document.querySelector("#space");
  var dust = document.querySelector("#dust");
  var title = document.querySelector("h1");
  var button = (id) => document.querySelector("#" + id);
  var explore = button("explore");
  var back = button("back");
  var motion = button("motion");
  var expand = button("expand");
  var guide = document.querySelector("#guide");
  var collection = document.querySelector("#collection");
  var objects = document.querySelector("#objects");
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  var works = [...document.querySelectorAll(".catalog button")].map(
    (link, i) => {
      link.dataset.index = String(i);
      const object = identity(link.dataset.work);
      link.dataset.object = object.type;
      return { link, ...object };
    },
  );
  var byGalaxy = new Map();
  works.forEach((work, i) => {
    const key = work.address;
    if (!byGalaxy.has(key)) byGalaxy.set(key, []);
    byGalaxy.get(key).push(i);
  });
  function workRegion(index) {
    const { col, row, slot } = works[index];
    return regionAt(galaxyAt(col, row, slot), 0);
  }
  var grouped = new WeakMap();
  function published(s) {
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
  function systemName(s, i) {
    return `${s.region.galaxy.name} ${s.region.number + 1}${"ABCDE"[i]}`;
  }
  function worldName(s, i) {
    return `${systemName(s, s.system)} ${"bcdefg"[i]}`;
  }
  async function start(ctx) {
    let w = 0,
      h = 0,
      unit = 0,
      background;
    let disk = await spiral(160);
    let web = await filaments(160);
    const elliptical = document.createElement("canvas");
    elliptical.width = elliptical.height = 768;
    const halo = elliptical.getContext("2d");
    halo.globalCompositeOperation = "lighter";
    for (const r of [384, 270, 161, 90, 48, 24])
      glow(halo, 384, 384, r, "#ffe0aa48");
    const scatter = random(36);
    for (let i = 0; i < 16000; i++) {
      const a = scatter() * tau4,
        r = scatter() ** 1.6 * 372;
      halo.fillStyle = i % 4 ? "#ffcb7b50" : "#accaff60";
      halo.fillRect(384 + r * Math.cos(a), 384 + r * Math.sin(a), 1, 1);
    }
    function thumbnail(source) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(source, 0, 0, 64, 64);
      return c;
    }
    const faintSpiral = thumbnail(disk),
      faintHalo = thumbnail(elliptical);
    const shadow = document.createElement("canvas");
    shadow.width = shadow.height = 256;
    const shadowCtx = shadow.getContext("2d");
    shadowCtx.translate(128, 128);
    singularity(397, 32)(shadowCtx, 32, 0, 0);
    const holes = new WeakMap();
    const forming = new WeakMap();
    let gpu;
    let volume;
    const textures = new WeakMap();
    let planets,
      attempted = false,
      disposed = false;
    function loadPlanets() {
      if (attempted) return;
      attempted = true;
      planetGPU(() => {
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
        .catch(() => {});
    }
    const clouds = new WeakMap();
    let paused = reduced.matches,
      frame = 0,
      last = 0,
      activeUntil = 0;
    const adaptive = resolution();
    let slowPlanetFrames = 0;
    let scene = { ...initial },
      velocity = 0;
    const history = [];
    let targets = [],
      locations = [];
    let travel;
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
      ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
      request();
    }
    function show(i, x, y) {
      const target = targets[i];
      if (!target) return;
      locations[i] = { x, y };
      place(target, x, y);
    }
    function place(el, x, y) {
      const left = `${Math.round(x)}px`,
        top = `${Math.round(y)}px`;
      if (el.style.left !== left) el.style.left = left;
      if (el.style.top !== top) el.style.top = top;
      el.toggleAttribute("data-above", y > h * 0.64);
    }
    function diskAt(x, y, r, turn, pitch, roll, alpha, source = disk) {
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
    function renderGalaxy(s, opacity = 1) {
      ctx.save();
      ctx.globalAlpha = opacity;
      const cx = w / 2,
        cy = h / 2;
      const r = Math.max(w, h) * 2.6 * s.zoom;
      const { galaxy, systems, sights } = s.region;
      const roll =
        (h > w ? -0.48 : 0.12) + galaxy.roll + s.region.number * 0.71;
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
      function orbit(angle, distance) {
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
          (tau4 * i) / count,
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
          flare(
            ctx,
            p.x,
            p.y,
            sight ? 1.9 : 3.1,
            systems[i]?.color ?? "#aadfff",
          );
          if (systems[i]?.binary) flare(ctx, p.x + 7, p.y - 5, 1.8, "#ffe5b2");
        }
      }
      published(s).forEach((group, j) => {
        const i = group[0];
        const work = works[i];
        const p = orbit(work.angle, work.radius);
        if (s === scene) {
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
          if (work.type === "Binary")
            flare(ctx, p.x + 5, p.y - 4, 1, "#fff1cc");
        }
      });
      ctx.restore();
    }
    const neighbourhood = starMap();
    const fieldButtons = new Map();
    const visible = new Set();
    let restoreGalaxy;
    const coordinates = document.querySelector("#level");
    const rng = random(185);
    const distant = Array.from({ length: 180 }, () => ({
      x: rng(),
      y: rng(),
      z: 0.35 + 4.8 * rng(),
      r: 0.003 + 0.042 * rng() ** 5,
      light: 0.19 + 0.75 * rng(),
    }));
    function fieldButton(g, x, y) {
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
      s,
      depth = s.level === "opening" ? -1.25 : 1,
      target,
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
        if (coordinates.textContent !== sector)
          coordinates.textContent = sector;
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
    function system(s) {
      const cx = w / 2,
        cy = h * 0.52,
        spin = s.turn + s.time * 0.081;
      const star = s.region.systems[s.system];
      const { color, worlds } = star;
      const radius = unit * star.radius * Math.sqrt(s.zoom);
      const pitch = clamp(0.72 + s.tilt, -1.38, 1.38);
      const planets = worlds.map((body, i) => {
        const d = 0.49 + (0.51 * (i + 1)) / worlds.length;
        const angle =
          s.turn +
          (s.time * 0.044) / d ** 1.5 +
          (i * tau4) / worlds.length +
          star.phase;
        const rx =
          Math.min(w * 0.355, h * 0.56) * d * clamp(s.zoom, 0.86, 1.09);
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
        ctx.ellipse(cx, cy, rx, ry, 0, 0, tau4);
        ctx.stroke();
        if (s === scene) show(i, x, y);
        return { body, x, y, z };
      });
      const belt = random(179);
      ctx.fillStyle = "#dcc8b98a";
      for (let i = 0; star.belt && i < 650; i++) {
        const a = belt() * tau4 + spin * 0.35,
          d = 0.64 + belt() * 0.071;
        ctx.fillRect(
          cx + Math.cos(a) * Math.min(w * 0.355, h * 0.56) * d,
          cy + Math.sin(a) * Math.min(h * 0.29, w * 0.46) * d * Math.cos(pitch),
          1,
          1,
        );
      }
      function drawPlanet({ body, x, y, z }) {
        const { color } = body,
          r = body.size * (1 + z * 0.21);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(cy - y, cx - x));
        glow(ctx, 0, 0, r * 2.3, color + "75");
        const g = ctx.createRadialGradient(
          r * 0.77,
          0,
          0,
          r * 0.46,
          0,
          r * 1.2,
        );
        g.addColorStop(0, "white");
        g.addColorStop(0.41, color);
        g.addColorStop(1, "#030514");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, tau4);
        ctx.fill();
        if (body.ringed) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.8, r * 0.24, -0.55, 0, tau4);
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
    function closeup(s) {
      const work = s.level === "work" ? works[s.index] : undefined;
      const seed = work?.seed ?? s.region.seed + s.index;
      const spin = s.turn + s.time * 0.076 + (work?.phase ?? 0);
      const type = work?.type ?? s.region.sights[s.index];
      const star = s.region.systems[s.system];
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
            ? star.worlds[s.index]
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
        const { texture, rings } = textures.get(s);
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
          if (canvas.dataset.planet !== backend)
            canvas.dataset.planet = backend;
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
        const color = work.color;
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
            clouds.get(s),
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
        holes.get(s)(ctx, size * 0.153, spin, s.tilt);
      } else {
        if (!clouds.has(s)) forming.set(s, nebula(seed, type));
        const step = forming.get(s)?.next();
        if (step) {
          clouds.set(s, step.value);
          if (step.done) forming.delete(s);
          else request();
        }
        const cloud = clouds.get(s);
        const r = unit * 0.65 * s.zoom;
        ctx.rotate(-0.66 + spin * 0.45);
        ctx.scale(1, Math.cos(s.tilt));
        ctx.drawImage(cloud, -r, -r, 2 * r, 2 * r);
      }
      ctx.restore();
    }
    function drawScene(s) {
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
    function draw(now) {
      frame = 0;
      if (!w || !h || document.hidden || guide.open || collection?.open) return;
      const dt = now - last;
      if (!paused || travel) {
        request();
        if (
          dt <
          (travel || now < activeUntil || Math.abs(velocity) > 0.00001
            ? 15
            : 31)
        )
          return;
        if (adaptive.sample(dt, !!travel)) resize();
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
          const mix = (a, b) => a + (b - a) * t;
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
    function navigate(next, point, out = false, focus) {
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
      level,
      index = 0,
      target = index,
      galaxy,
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
          targets[previous.target] ??
          (scene.level === "opening" ? explore : back)
        ).focus();
    }
    function target(name, level, index, work = false) {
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
      back.hidden = document.querySelector("#zoom").hidden = opening;
      const deep = s.level === "galaxy";
      button("depth").hidden = !deep && s.level !== "work";
      button("depth").textContent = deep ? "Deep field" : "Locate";
      button("previous").hidden = button("next").hidden = opening;
      document.querySelector("#atlas").hidden = opening;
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
          s.region.systems[s.system].worlds.length === 1) ||
        (s.level === "work" && works.length === 1)
      )
        button("previous").hidden = button("next").hidden = true;
      for (const id of ["previous", "next"]) {
        const label = (id === "previous" ? "Previous " : "Next ") + group;
        button(id).title = label;
        button(id).setAttribute("aria-label", label);
      }
      document.querySelector("#detail").hidden = s.level !== "work";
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
            const i = group[0];
            const multiple = group.length > 1;
            const el = target(
              multiple
                ? `${group.length} published works`
                : works[i].link.textContent,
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
          level.textContent = systems[s.system].binary
            ? "Binary system"
            : systems[s.system].type;
          title.textContent = systemName(s, s.system);
          systems[s.system].worlds.forEach((_, i) =>
            target(worldName(s, i), "world", i),
          );
          break;
        case "world":
          level.textContent = systems[s.system].worlds[s.index].type;
          title.textContent = worldName(s, s.index);
          break;
        case "phenomenon":
          level.textContent = galaxy.name;
          title.textContent = sights[s.index];
          break;
        case "work": {
          const work = works[s.index];
          title.textContent = `V–${work.seed.toString(36).toUpperCase()}`;
          level.textContent = `${work.type} · ${galaxy.name}`;
          const link = document.querySelector("#poem");
          link.href = work.link.dataset.path;
          link.textContent = work.link.textContent + " ↗";
        }
      }
      if (
        !opening &&
        !document.activeElement?.closest("#atlas button:not([hidden])")
      )
        back.focus({ preventScroll: true });
    }
    function visitWork(index) {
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
    function cycle(step) {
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
              : region.systems[scene.system].worlds.length;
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
    function setMotion(stop) {
      paused = stop;
      velocity = 0;
      if (stop) {
        travel = undefined;
        objects.removeAttribute("inert");
      }
      motion.title = paused ? "Resume motion" : "Pause motion";
      motion.setAttribute("aria-label", motion.title);
      motion
        .querySelector("path")
        .setAttribute("d", paused ? "M7 5l11 7-11 7z" : "M9 5v14M15 5v14");
      request();
    }
    function reset() {
      scene.turn = scene.time = scene.tilt = velocity = 0;
      scene.zoom = 1;
      request();
    }
    function zoom(factor, x = w / 2, y = h / 2) {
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
        const delta = 1 / old - 1 / scene.zoom;
        scene.turn += (x / w - 0.5) * delta;
        scene.tilt += (y / h - 0.5) * delta;
      }
      request();
    }
    function orbit(dx, dy) {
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
      if (!travel) objects.querySelector(`[data-work="${index}"]`)?.focus();
    };
    button("previous").onclick = () => cycle(-1);
    button("next").onclick = () => cycle(1);
    button("help").onclick = () => guide.showModal();
    guide.onclose = request;
    let openWorks;
    if (collection) {
      let appendPage = function () {
          const page = matches
            .slice(shown, shown + 40)
            .map((i) => works[i].link);
          catalog.append(...page);
          shown += page.length;
          more.hidden = shown === matches.length;
          count.textContent = search.hidden
            ? ""
            : `${shown} of ${matches.length} shown`;
          return page[0];
        },
        filter = function () {
          const query = search.value.trim().toLowerCase();
          matches = query
            ? scope.filter((i) =>
                works[i].link.textContent.toLowerCase().includes(query),
              )
            : scope;
          catalog.replaceChildren();
          shown = 0;
          appendPage();
          catalog.scrollTop = 0;
        };
      button("random-work").onclick = () => {
        collection.close();
        const choices =
          scene.level === "work" && scope.length > 1
            ? scope.filter((i) => i !== scene.index)
            : scope;
        enter("work", choices[Math.floor(Math.random() * choices.length)], -1);
      };
      const catalog = collection.querySelector(".catalog");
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
      search.oninput = filter;
      more.onclick = () => appendPage()?.focus();
      openWorks = (group = all) => {
        scope = group;
        search.value = "";
        search.hidden = scope.length <= 40;
        collection.querySelector("h2").textContent =
          group === all ? "Published works" : `Cluster · ${group.length} works`;
        filter();
        collection.showModal();
      };
      if (all.length > 40) filter();
      button("works").onclick = () => openWorks();
      collection.onclose = request;
      catalog.onclick = (event) => {
        const link = event.target.closest("button[data-index]");
        if (!link) return;
        collection.close();
        enter("work", Number(link.dataset.index), -1);
      };
    }
    const controls = document.querySelectorAll("#zoom button");
    controls[0].onclick = () => zoom(0.83);
    controls[1].onclick = reset;
    controls[2].onclick = () => zoom(1.2);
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
    document.querySelector(".tools").hidden = explore.hidden = false;
    resize();
    dust.hidden = true;
    root.dataset.graphics = "canvas";
    setMotion(paused);
    web = await filaments(512);
    request();
    disk = await spiral(w < 700 ? 768 : 1152);
    request();
  }
  var ctx = canvas.getContext("2d", { alpha: false });
  if (ctx) start(ctx);
  else document.querySelector("#level").textContent = "Canvas unavailable";
})();
