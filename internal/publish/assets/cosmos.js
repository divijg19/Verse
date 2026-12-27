(() => {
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
  function sky(w, h) {
    const ctx = layer(w, h),
      rng = random(381);
    ctx.fillStyle = "#030510";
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
        i % 2 ? "#7236790a" : "#2d69c70c",
      );
    }
    for (let i = 0; i < (w * h) / 360; i++) {
      const x = rng() * w,
        y = rng() * h,
        s = rng() ** 6;
      ctx.globalAlpha = 0.25 + 0.7 * rng();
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
        const n = clouds(11 * u, 11 * v),
          fine = noise(x * 250, y * 250);
        const wave = Math.cos(2 * a + 4 * n + Math.sin(a * 3) * 0.32);
        const arms =
          (0.5 + 0.5 * wave) ** 3 +
          0.26 * (0.5 + 0.5 * Math.sin(4 * a + 6 * n)) ** 3;
        const dust = Math.max(0, (n - 0.33) * 3.8) ** 2 * (0.65 + fine);
        const fade = (1 - r) ** 2;
        const blue = (0.21 + arms * 1.8) * dust * fade * (1 - Math.exp(-5 * r));
        const core = (1.6 + 1.7 * n) * Math.exp(-8 * r) * (0.15 + dust * 0.7);
        const rose = Math.max(0, noise(x * 28, y * 28) - 0.63) * blue;
        const k = 4 * (j * size + i);
        d[k] = blue * 109 + core * 260 + rose * 650;
        d[k + 1] = blue * 144 + core * 157 + rose * 40;
        d[k + 2] = blue * 255 + core * 103 + rose * 310;
        d[k + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(size / 2, size / 2);
    for (let i = 0; i < size * 64; i++) {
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
  function world(kind, color) {
    const size = 384,
      ctx = layer(size),
      image = ctx.createImageData(size, size);
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const columns = 1024;
    const terrain = new Float32Array(size * columns);
    const longitude = new Uint16Array(size * size);
    const light = new Float32Array(size * size);
    const rim = new Float32Array(size * size);
    for (let j = 0; j < size; j++) {
      const y = (2 * j) / size - 1,
        radius = Math.sqrt(1 - y * y);
      for (let i = 0; i < columns; i++) {
        const lon = (i * tau) / columns;
        const u = Math.sin(lon) * radius,
          v = Math.cos(lon) * radius;
        const n = clouds(u * 5 + kind * 4, y * 6 + v * 2);
        const band = 0.5 + 0.5 * Math.sin(y * 59 + n * 8 + noise(u * 3, y * 9));
        terrain[j * columns + i] = kind % 3 === 1 ? n * 0.6 + band * 0.4 : n;
      }
    }
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const x = (2 * i) / size - 1,
          y = (2 * j) / size - 1,
          z2 = 1 - x * x - y * y;
        if (z2 < 0) continue;
        const z = Math.sqrt(z2),
          k = j * size + i;
        longitude[k] = Math.round((1 + Math.atan2(x, z) / tau) * columns);
        const sun = Math.max(0, z * 0.48 - x * 0.8 - y * 0.46);
        light[k] = 0.035 + sun ** 0.7;
        rim[k] = (1 - z) ** 3 * (0.12 + sun);
        image.data[k * 4 + 3] = 255;
      }
    let last = NaN;
    return (phase) => {
      const shift = Math.round((phase * columns) / tau);
      if (last === shift) return ctx.canvas;
      last = shift;
      for (let k = 0; k < light.length; k++) {
        if (!light[k]) continue;
        const height =
          terrain[
            Math.floor(k / size) * columns +
              ((longitude[k] + shift) & (columns - 1))
          ];
        const cloud = Math.max(0, height - 0.55) * 390;
        for (let c = 0; c < 3; c++) {
          image.data[k * 4 + c] =
            (rgb[c] * (0.28 + height * 1.15) + cloud) * light[k] +
            rim[k] * 210 +
            (c + 1) * 3;
        }
      }
      ctx.putImageData(image, 0, 0);
      return ctx.canvas;
    };
  }

  // web/ts/cosmos.ts
  var systems = [
    {
      name: "Vesper",
      color: "#ffbd78",
      worlds: ["Cinder", "Aurelia", "Ember"],
    },
    { name: "Lyra", color: "#92dfff", worlds: ["Pelagos", "Cirrus", "Rime"] },
    { name: "Iris", color: "#e5afff", worlds: ["Mauve", "Opal", "Dusk"] },
  ];
  var colors = [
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
  var descriptions = [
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
  var tau2 = 2 * Math.PI;
  var clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  var root = document.querySelector("main");
  var canvas = document.querySelector("canvas");
  var title = document.querySelector("h1");
  var button = (id) => document.querySelector("#" + id);
  var explore = button("explore");
  var back = button("back");
  var motion = button("motion");
  var zoom = document.querySelector("#zoom");
  var detail = document.querySelector("#detail");
  var guide = document.querySelector("dialog");
  var objects = document.querySelector("#objects");
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  async function start(ctx) {
    let w = 0,
      h = 0,
      background;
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
    let pointer;
    const pointers = new Map();
    let surface;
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
    function draw(now) {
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
      const star = systems[system];
      if (scale < 3) {
        ctx.globalCompositeOperation = "lighter";
        const size = scale === 2 ? unit * 0.028 * mag : radius * 0.009;
        glow(
          ctx,
          0,
          0,
          size * 6,
          scale === 2 ? star.color + "4a" : "#ffbc7166",
        );
        flare(ctx, 0, 0, size, scale === 2 ? star.color : "#ffdcb4");
        ctx.globalCompositeOperation = "source-over";
      }
      if (scale === 3) {
        let rings = function (front) {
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
              front ? Math.PI : tau2,
            );
            ctx.stroke();
          }
        };
        const kind = system * 3 + planet,
          color = colors[kind];
        const r = unit * 0.21 * mag;
        surface ??= world(kind, color);
        ctx.rotate(-0.25 + tilt);
        glow(ctx, 0, 0, r * 1.6, color + "88");
        rings(false);
        ctx.drawImage(surface(spin * 3), -r, -r, 2 * r, 2 * r);
        rings(true);
        const moon = spin * 4;
        if (Math.sin(moon) > 0 || Math.abs(Math.cos(moon)) > 0.77) {
          const x = Math.cos(moon) * r * 1.36,
            y = Math.sin(moon) * r * 0.48;
          ctx.fillStyle = "#cdc3bb";
          ctx.beginPath();
          ctx.arc(x, y, r * 0.057, 0, tau2);
          ctx.fill();
          glow(ctx, x + r * 0.02, y + r * 0.02, r * 0.07, "#151226");
        }
      }
      objects.querySelectorAll("button").forEach((target, i) => {
        const orbit = scale === 2 ? 0.63 + i * 0.17 : 0.88;
        const rx =
          Math.min(w * 0.33, h * 0.52) * orbit * clamp(mag, 0.78, 1.12);
        const ry = Math.min(h * 0.225, w * 0.41) * orbit * clamp(mag, 0.8, 1.1);
        const a = (i * tau2) / 3 + spin * (scale === 2 ? 2 : 1) - 0.38;
        const x = rx * Math.cos(a),
          y = ry * Math.sin(a) + clamp(tilt, -0.18, 0.18) * ry * Math.cos(a);
        const near = pointer
          ? Math.max(
              0,
              1 - Math.hypot(pointer.x - cx - x, pointer.y - cy - y) / 100,
            )
          : 0;
        const color = scale === 2 ? colors[system * 3 + i] : systems[i].color;
        if (scale === 2) {
          ctx.save();
          ctx.transform(1, (clamp(tilt, -0.18, 0.18) * ry) / rx, 0, 1, 0, 0);
          ctx.strokeStyle = `rgba(239,221,194,${0.22 + 0.44 * near})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, tau2);
          ctx.stroke();
          ctx.restore();
          glow(ctx, x, y, 26 + near * 18, color + "66");
          const g = ctx.createRadialGradient(x - 4, y - 3, 1, x, y, 12);
          g.addColorStop(0, "white");
          g.addColorStop(0.32, color);
          g.addColorStop(1, "#050513");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, 11, 0, tau2);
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
    function visit(next, index = 0) {
      const previous = scale;
      scale = next;
      if (next === 2 && previous === 1) system = index;
      if (next === 3) planet = index;
      const star = systems[system];
      if (next) root.dataset.scale = String(next);
      else delete root.dataset.scale;
      title.textContent = [
        "The Universe",
        "The Spiral",
        star.name,
        star.worlds[planet],
      ][next];
      document.querySelector("#level").textContent = [
        "✧",
        "Galaxy",
        "Stellar system",
        star.name + "  /  0" + (planet + 1),
      ][next];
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
        detail.querySelector("p").textContent = descriptions[kind];
        const poem = detail.querySelector("a");
        if (poem) {
          const works = detail
            .querySelector("template")
            .content.querySelectorAll("a");
          const work = works[kind % works.length];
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
        objects
          .querySelectorAll("button")
          [next === 1 ? system : planet]?.focus();
      else back.focus();
    }
    function setMotion(stop) {
      paused = stop;
      motion.title = paused ? "Resume motion" : "Pause motion";
      motion.setAttribute("aria-label", motion.title);
      motion
        .querySelector("path")
        .setAttribute("d", paused ? "M7 5l11 7-11 7z" : "M9 5v14M15 5v14");
      request();
    }
    function magnify(amount) {
      mag = clamp(mag * amount, 0.65, 1.55);
      request();
    }
    function rotate(x, y) {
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
    controls[0].onclick = () => magnify(0.85);
    controls[1].onclick = reset;
    controls[2].onclick = () => magnify(1.18);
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
          magnify(
            Math.hypot(other.x - e.clientX, other.y - e.clientY) / before,
          );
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
    document.querySelector(".tools").hidden = explore.hidden = false;
    resize();
    setMotion(paused);
    disk = await spiral(innerWidth < 700 ? 800 : 1280);
    request();
  }
  var ctx = canvas.getContext("2d", { alpha: false });
  if (ctx) start(ctx);
  else document.querySelector("#level").textContent = "Canvas unavailable";
})();
