(() => {
  // web/ts/celestial.ts
  var re = (e, n, t) => Math.min(t, Math.max(n, e));
  function Ct(e, n, t, a, i) {
    const c = new Map();
    let l = false;
    e.onpointerdown = (r) => {
      if (r.button !== 0) return;
      if (
        i
          ? !(r.target instanceof Element && r.target.closest(i))
          : r.target !== e
      )
        return;
      if (r.target === e) e.setPointerCapture(r.pointerId);
      c.set(r.pointerId, { x: r.clientX, y: r.clientY });
      l = c.size > 1;
    };
    e.onpointermove = (r) => {
      const s = c.get(r.pointerId);
      if (!s) return;
      const p = r.clientX - s.x,
        b = r.clientY - s.y;
      if (!l && Math.hypot(p, b) < 4) return;
      l = true;
      if (!e.hasPointerCapture(r.pointerId)) e.setPointerCapture(r.pointerId);
      const M = [...c.values()].find((u) => u !== s);
      if (M) {
        const u = Math.hypot(M.x - s.x, M.y - s.y);
        if (u > 2)
          t(
            Math.hypot(M.x - r.clientX, M.y - r.clientY) / u,
            (M.x + r.clientX) / 2,
            (M.y + r.clientY) / 2,
          );
      } else n(p, b);
      s.x = r.clientX;
      s.y = r.clientY;
    };
    e.onpointerup = (r) => {
      c.delete(r.pointerId);
    };
    e.onclick = (r) => {
      if (l || !(r.target instanceof Element) || r.target.closest("button"))
        return;
      if (i ? r.target.matches(i) : r.target === e) a?.();
    };
    if (i)
      e.addEventListener(
        "click",
        (r) => {
          if (
            l &&
            r.detail &&
            r.target instanceof Element &&
            r.target.closest(i)
          ) {
            r.preventDefault();
            r.stopPropagation();
          }
        },
        true,
      );
    e.onlostpointercapture = e.onpointercancel = (r) => {
      if (r.type === "pointercancel" || !e.hasPointerCapture(r.pointerId))
        c.delete(r.pointerId);
    };
    e.onwheel = (r) => {
      if (r.ctrlKey || r.metaKey) return;
      if (i && !(r.target instanceof Element && r.target.closest(i))) return;
      r.preventDefault();
      t(Math.exp(-re(r.deltaY, -160, 160) * 0.0016), r.clientX, r.clientY);
    };
  }
  function At(e, n) {
    function t() {
      const a = document.fullscreenElement === e;
      n.setAttribute("aria-pressed", String(a));
      n.title = a ? "Exit fullscreen" : "Fullscreen";
      n.setAttribute("aria-label", n.title);
    }
    if (!document.fullscreenEnabled) {
      n.hidden = true;
      return () => {};
    }
    t();
    n.onclick = () => {
      const a = document.fullscreenElement
        ? document.exitFullscreen()
        : e.requestFullscreen();
      a.catch(() => {
        n.title = "Fullscreen unavailable";
      });
    };
    document.addEventListener("fullscreenchange", t);
    return () => document.removeEventListener("fullscreenchange", t);
  }

  // web/ts/galaxy.ts
  var Be = Math.PI * 2;
  function V(e) {
    return () => {
      e = (Math.imul(e, 1664525) + 1013904223) >>> 0;
      return e / 4294967296;
    };
  }
  var an = V(740);
  var Ze = Float32Array.from({ length: 65536 }, an);
  function Pe(e, n) {
    const t = Math.floor(e),
      a = Math.floor(n);
    const i = (a & 255) << 8,
      c = ((a + 1) & 255) << 8;
    const l = t & 255,
      r = (t + 1) & 255;
    const s = e - t,
      p = n - a;
    return (
      (Ze[i + l] * (1 - s) + Ze[i + r] * s) * (1 - p) +
      (Ze[c + l] * (1 - s) + Ze[c + r] * s) * p
    );
  }
  function Ee(e, n) {
    return (
      Pe(e, n) * 0.45 +
      Pe(e * 2.2, n * 2.2) * 0.26 +
      Pe(e * 5, n * 5) * 0.16 +
      Pe(e * 12, n * 12) * 0.09 +
      Pe(e * 27, n * 27) * 0.04
    );
  }
  function et(e, n = e) {
    const t = document.createElement("canvas");
    t.width = e;
    t.height = n;
    return t.getContext("2d");
  }
  function _(e, n, t, a, i) {
    const c = e.createRadialGradient(n, t, 0, n, t, a);
    c.addColorStop(0, i);
    c.addColorStop(1, "transparent");
    e.fillStyle = c;
    e.fillRect(n - a, t - a, a * 2, a * 2);
  }
  function de(e, n, t, a, i) {
    e.save();
    e.translate(n, t);
    _(e, 0, 0, a * 10, i + "24");
    _(e, 0, 0, a * 4, i + "aa");
    e.fillStyle = "#fff";
    e.beginPath();
    e.arc(0, 0, a, 0, Be);
    e.fill();
    for (let c = 0; c < 4; c++) {
      e.rotate(Be / 4);
      e.beginPath();
      e.moveTo(-a * 0.32, 0);
      e.lineTo(0, a * 6);
      e.lineTo(a * 0.32, 0);
      e.fill();
    }
    e.restore();
  }
  async function mt(e) {
    const n = et(e),
      t = n.createImageData(e, e);
    const a = V(138);
    let i = performance.now();
    for (let c = 0; c < e; c++) {
      if (e > 256 && performance.now() - i > 5) {
        await new Promise(requestAnimationFrame);
        i = performance.now();
      }
      for (let l = 0; l < e; l++) {
        const r = l / e,
          s = c / e;
        const p = Ee(r * 4, s * 4);
        const b = Ee(5 * r + p, 5 * s + p * 0.7);
        const M = Ee(27 * r + 3 * b, 27 * s + 2 * p);
        const u = Math.abs(b - 0.5 + (M - 0.5) * 0.23);
        const h = Math.min(1, 9 * Math.min(r, s, 1 - r, 1 - s));
        const m =
          h *
          (0.1 + 0.9 * p) *
          (0.32 + M) ** 3 *
          (0.5 + a()) *
          (36 * Math.exp(-u * 13) + 48 * Math.exp(-u * 95));
        const k = (c * e + l) * 4;
        t.data[k] = m * (0.22 + p * 0.83);
        t.data[k + 1] = m * 0.74;
        t.data[k + 2] = m * (1.68 - p);
        t.data[k + 3] = 255;
      }
    }
    n.putImageData(t, 0, 0);
    return n.canvas;
  }
  function Et(e, n) {
    const t = et(e, n),
      a = V(381);
    t.fillStyle = "#010208";
    t.fillRect(0, 0, e, n);
    t.globalCompositeOperation = "lighter";
    for (let i = 0; i < 90; i++) {
      const c = a(),
        l = 0.84 - 0.68 * c + (a() - 0.5) * 0.6;
      _(
        t,
        c * e,
        l * n,
        Math.min(e, n) * (0.06 + a() * 0.27),
        i % 2 ? "#5c353707" : "#2d69c709",
      );
    }
    for (let i = 0; i < (e * n) / 230; i++) {
      const c = a() * e,
        l = a() * n,
        r = a() ** 6;
      t.globalAlpha = 0.12 + 0.67 * a();
      if (r > 0.981) de(t, c, l, 0.6 + a(), i % 2 ? "#90bcff" : "#ffce9a");
      else {
        t.fillStyle = i % 4 ? "#bfd7ff" : "#ffdfbf";
        t.fillRect(c, l, 0.55 + r, 0.55 + r);
      }
    }
    return t.canvas;
  }
  async function pt(e) {
    const n = et(e),
      t = n.createImageData(e, e),
      a = t.data;
    const i = V(274);
    let c = performance.now();
    for (let l = 0; l < e; l++) {
      if (e > 384 && performance.now() - c > 7) {
        await new Promise(requestAnimationFrame);
        c = performance.now();
      }
      for (let r = 0; r < e; r++) {
        const s = (2 * r) / e - 1,
          p = (2 * l) / e - 1,
          b = Math.sqrt(s * s + p * p);
        if (b >= 1) continue;
        const M = Math.atan2(p, s) + Math.log(1 + b * 10) * 3.8;
        const u = b * Math.cos(M),
          h = b * Math.sin(M);
        const m = Ee(11 * u, 11 * h) * 0.63 + Ee(21 * s, 21 * p) * 0.37,
          k = Pe(s * 250, p * 250);
        const I = Math.cos(2 * M + 4 * m + Math.sin(M * 3) * 0.32);
        const B =
          (0.5 + 0.5 * I) ** 3 +
          0.26 * (0.5 + 0.5 * Math.sin(4 * M + 6 * m)) ** 3;
        const L = Math.max(0, (m - 0.32) * 3.4) ** 2 * (0.55 + k);
        const H = (1 - b) ** 2;
        const A = (0.42 + B * 1.65) * L * H * (1 - Math.exp(-5 * b));
        const D = (1.6 + 1.7 * m) * Math.exp(-8 * b) * (0.15 + L * 0.7);
        const O = Math.max(0, Pe(s * 28, p * 28) - 0.63) * A;
        const Q = 4 * (l * e + r);
        a[Q] = A * 97 + D * 246 + O * 710;
        a[Q + 1] = A * 158 + D * 158 + O * 63;
        a[Q + 2] = A * 234 + D * 78 + O * 310;
        a[Q + 3] = 255;
      }
    }
    n.putImageData(t, 0, 0);
    n.globalCompositeOperation = "lighter";
    n.translate(e / 2, e / 2);
    for (let l = 0; l < e * 64; l++) {
      if (e > 384 && l % 512 === 0 && performance.now() - c > 5) {
        await new Promise(requestAnimationFrame);
        c = performance.now();
      }
      const r = i() ** 1.4 * 0.94;
      const s =
        (l % 2) * Math.PI -
        1 -
        Math.log(1 + 10 * r) * 3.8 +
        (i() + i() + i() - 1.5) * (l % 3 ? 1.1 : 6);
      const p = (r * Math.cos(s) * e) / 2,
        b = (r * Math.sin(s) * e) / 2;
      const M = (0.4 + i() ** 9 * 1.45) * Math.min(1, Math.sqrt(e / 950));
      n.globalAlpha = (1 - r) * i();
      n.fillStyle = l % 5 === 0 || r < 0.23 ? "#ffce9a" : "#a8ceff";
      n.fillRect(p, b, M, M);
      if (l % 310 === 0)
        _(n, p, b, 3 + i() * 13, l % 3 ? "#649dff99" : "#ff83b499");
    }
    n.globalAlpha = 1;
    _(n, 0, 0, e * 0.15, "#ffa66099");
    _(n, 0, 0, e * 0.048, "#ffdbad");
    return n.canvas;
  }
  function* Pt(e, n, t, a) {
    const i = [1, 3, 5].map((A) => parseInt(n.slice(A, A + 2), 16));
    const c = a <= 128 ? 256 : a <= 320 ? 512 : 1024;
    const l = new Uint8ClampedArray(a * c * 4);
    const r = V(t);
    const s = 3.5 + r() * 3,
      p = 33 + r() * 48;
    const b = (r() - 0.5) * 0.38;
    const M = r() * 2 - 1,
      u = r() * 0.8 - 0.4;
    const h = e % 3 === 1;
    const m = new Float32Array(c),
      k = new Float32Array(c);
    for (let A = 0; A < c; A++) {
      m[A] = Math.sin((A * Be) / c);
      k[A] = Math.cos((A * Be) / c);
    }
    const I = i[0] * (1 + b),
      B = i[1],
      L = i[2] * (1 - b);
    let H = performance.now();
    for (let A = 0; A < a; A++) {
      if (a > 128 && performance.now() - H > 5) {
        yield;
        H = performance.now();
      }
      const D = (2 * A) / a - 1,
        O = Math.sqrt(1 - D * D);
      for (let Q = 0; Q < c; Q++) {
        const Z = m[Q] * O,
          se = k[Q] * O;
        const U = Ee(
          Z * s + (t & 65535) / 256,
          D * s + se * 2 + (t >>> 16) / 256,
        );
        const ae = Ee(36 * Z + se * 17, 43 * D + U * 6);
        const be = Math.abs(0.5 - U * 0.65 - ae * 0.35);
        const ue = (A * c + Q) * 4;
        let le = 0.12 + U * 0.8 + ae * 0.66,
          y = Math.max(0, ae - 0.66) * 240;
        if (h) {
          const ee = Q / c - M;
          const ve = (ee - Math.round(ee)) ** 2 * 120 + (D - u) ** 2 * 74;
          const fe = D * p + U * 5 + ae * 2 + 5 / (1 + ve * 5);
          le =
            0.72 + 0.24 * Math.sin(fe) + 0.09 * Math.sin(fe * 3.2) + 0.28 * ae;
          y += Math.max(0, 0.52 - ve) * 95;
        } else if (e === 0) {
          le *= 0.55;
          const ee = Math.max(0, 1 - be * 39);
          l[ue] = I * le + ee * 250;
          l[ue + 1] = B * le + ee * 120;
          l[ue + 2] = L * le + ee * 22;
          l[ue + 3] = ee * 255;
          continue;
        } else if (e === 3 || e === 8) {
          const ee = U < (e === 3 ? 0.57 : 0.47);
          const ve = Math.max(0, Math.abs(D) + ae * 0.25 - 0.91) * 980;
          const fe = Math.max(0, ae + U * 0.23 - 0.67) * 650 + ve;
          l[ue] = (ee ? 18 : 120) * le + fe;
          l[ue + 1] = (ee ? 86 : 151) * le + fe;
          l[ue + 2] = (ee ? 153 : 85) * le + fe;
          continue;
        } else if (e === 5) le += 0.12 - Math.max(0, 1 - be * 70) * 0.48;
        else if (e === 2) le += 0.08 * Math.sin(160 * U + ae * 14);
        else le += 0.22 * (ae - 0.5);
        l[ue] = I * le + y;
        l[ue + 1] = B * le + y;
        l[ue + 2] = L * le + y;
      }
    }
    return { size: a, columns: c, pixels: l };
  }
  function ln(e, n) {
    const t = new Uint16Array(e * e);
    const a = new Uint16Array(e * e),
      i = new Uint8ClampedArray(e * e);
    for (let c = 0; c < e; c++) {
      for (let l = 0; l < e; l++) {
        const r = (2 * l) / e - 1,
          s = (2 * c) / e - 1,
          p = 1 - r * r - s * s;
        if (p < 0) continue;
        const b = Math.sqrt(p),
          M = c * e + l;
        t[M] = Math.round((1 + Math.atan2(r, b) / Be) * n);
        const u = Math.max(0, b * 0.28 - r * 0.86 - s * 0.43);
        a[M] = Math.round(255 * (0.035 + u ** 0.7));
        i[M] = (1 - b) ** 3 * (0.12 + u) * 215;
      }
    }
    return { size: e, longitude: t, light: a, rim: i };
  }
  var dt = [];
  function sn({ size: e, columns: n, pixels: t }) {
    const a = e <= 128 ? 0 : 1;
    if (dt[a]?.size !== e) dt[a] = ln(e, n);
    const { longitude: i, light: c, rim: l } = dt[a];
    const r = et(e),
      s = r.createImageData(e, e);
    let p = NaN;
    return (b) => {
      const M = Math.round((b * n) / Be);
      if (p === M) return r.canvas;
      p = M;
      const u = s.data;
      for (let h = 0, m = 0; h < e; h++)
        for (let k = 0; k < e; k++, m++) {
          if (!c[m]) continue;
          const I = (h * n + ((i[m] + M) & (n - 1))) * 4;
          const B = Math.max(c[m], t[I + 3]) / 255,
            L = l[m];
          u[m * 4] = t[I] * B + L * 0.64 + 3;
          u[m * 4 + 1] = t[I + 1] * B + L * 0.87 + 6;
          u[m * 4 + 2] = t[I + 2] * B + L + 9;
          u[m * 4 + 3] = 255;
        }
      r.putImageData(s, 0, 0);
      return r.canvas;
    };
  }
  function Tt(e, n, t, a) {
    const i = Pt(e, n, t, 128).next();
    if (!i.done) throw new Error("Incomplete world preview");
    const c = Pt(e, n, t, a);
    let l;
    return {
      surface: i.value,
      texture(r) {
        l ??= sn(this.surface);
        return l(r);
      },
      ready: false,
      refine() {
        if (this.ready) return;
        const r = c.next();
        if (r.done) {
          l = undefined;
          this.surface = r.value;
          this.ready = true;
        }
      },
    };
  }

  // web/ts/cosmos-navigation.ts
  function ht(e, n) {
    return re((n - e.start) / e.duration, 0, 1);
  }
  function Rt(e, n, t, a, i, c, l) {
    const r = c?.previous === n ? ht(c, l) : 1;
    const s = n.level === e.level ? 620 : a ? 900 : 1250;
    return {
      start: l - s * (1 - r),
      duration: s,
      from: t,
      out: a,
      previous: e,
      focus: i,
    };
  }

  // web/ts/cosmos-renderer.ts
  function It(e, n, t, a) {
    const i = Math.min(t, 2, Math.sqrt(2400000 / (e * n))) * a;
    const c = Math.max(1, Math.floor(e * i)),
      l = Math.max(1, Math.floor(n * i));
    return { width: c, height: l, bytes: c * l * 4 * 3 };
  }
  function Lt() {
    let e = 0,
      n = 0,
      t = 1;
    return {
      get quality() {
        return t;
      },
      sample(a, i) {
        if (a <= 0 || a >= 200) {
          e = n = 0;
          return false;
        }
        n = t < 1 && !i && a < 38 ? n + 1 : 0;
        e = a > 48 ? Math.min(8, e + 1) : Math.max(0, e - 1);
        if (e >= 8 && t > 0.65) t *= 0.8;
        else if (n >= 300) t = Math.min(1, t / 0.8);
        else return false;
        n = e = 0;
        return true;
      },
    };
  }

  // web/ts/phenomena.ts
  var ge = Math.PI * 2;
  function qt(e, n) {
    const t = document.createElement("canvas");
    t.width = 768;
    t.height = 512;
    const a = t.getContext("2d"),
      i = V(e);
    a.translate(0, 256);
    a.globalCompositeOperation = "lighter";
    const c = 92 + i() * 74;
    const l = a.createLinearGradient(0, 0, 760, 0);
    l.addColorStop(0, "#cbffff");
    l.addColorStop(0.3, "#529aff");
    l.addColorStop(1, "#2758ff00");
    const r = a.createLinearGradient(0, 0, 660, 0);
    r.addColorStop(0, "#fcffd4");
    r.addColorStop(0.3, "#dfaf79");
    r.addColorStop(1, "#ff8d6000");
    for (let s = 0; s < 480; s++) {
      const p = !n && s % 3 !== 0;
      const b = i() + i() + i() - 1.5;
      const M = p ? c + b * 108 : b * (n ? 85 : 38);
      a.lineWidth = 0.5 + 7 * i() ** 3;
      a.globalAlpha = 0.008 + 0.065 * i() ** 4;
      a.strokeStyle = p ? r : l;
      a.beginPath();
      a.moveTo(0, b * 16);
      a.quadraticCurveTo(310, b * 27, 768, M);
      a.stroke();
    }
    for (let s = 0; s < 1800; s++) {
      const p = i();
      a.fillStyle = n ? "#b3dfff" : "#fff1ce";
      a.globalAlpha = i() * (1 - p) ** 2;
      a.fillRect(
        730 * p,
        (n ? 0 : c * p * p) + (i() + i() - 1) * (18 + 110 * p),
        1.5,
        1.5,
      );
    }
    return t;
  }
  function* Bt(e, n) {
    const t = n === "Star cluster";
    const a = n === "Planetary nebula" || n === "Supernova remnant";
    const i = n === "Dark nebula";
    const c =
      n === "Reflection nebula"
        ? ["#70bfff0f", "#5977ea18"]
        : n === "Stellar nursery"
          ? ["#ffbb7911", "#db3d7f18"]
          : n === "Supernova remnant"
            ? ["#ff633912", "#8fefff12"]
            : ["#49bedf0b", "#e3425c15"];
    const l = document.createElement("canvas");
    l.width = l.height = 960;
    const r = l.getContext("2d"),
      s = V(e);
    const p = n === "Stellar nursery" ? 5 : i ? 3 : 2 + (e % 3);
    const b = s() * ge;
    const M = 0.12 + 0.27 * s();
    r.translate(480, 480);
    r.globalCompositeOperation = "lighter";
    const u = t ? 0.68 + s() * 0.32 : 1;
    for (let h = 0; h < (t ? 15000 : 9000); h++) {
      if (!t && h > 0 && h <= 1700 && h % 200 === 0) yield l;
      const m = s() * ge;
      const k =
        0.51 +
        (0.16 + 0.1 * Math.sin(b)) * Math.cos(p * m) +
        0.087 * Math.sin(7 * m + b) +
        0.025 * Math.sin(24 * m);
      const I =
        420 *
        (t
          ? s() ** 2
          : a
            ? 0.64 +
              0.18 * s() +
              0.07 * Math.sin(7 * m + b) +
              0.04 * Math.sin(17 * m + b)
            : k * (0.62 + 0.58 * s()));
      const B = m + (M * I) / 260;
      const L = Math.cos(B) * I,
        H = Math.sin(B) * I * u;
      if (!t && h < 1700) {
        r.globalAlpha = Math.min(1, I / 164);
        _(r, L, H, 5 + 49 * s(), c[h % 3 ? 0 : 1]);
      } else {
        r.fillStyle = h % 3 ? "#9fcaff" : "#ffd29a";
        r.globalAlpha = t ? s() * 0.8 : 0.12;
        const A = 0.4 + s() ** 6 * 1.7;
        r.fillRect(L, H, A, A);
      }
    }
    r.globalAlpha = 1;
    if (!t) {
      const h = n === "Stellar nursery" || n === "Supernova remnant";
      for (let m = 0; m < 76; m++) {
        if (m % 16 === 0) yield l;
        const k = b + s() * ge;
        const I = 0.15 + s() * 0.9;
        const B = a ? 0.72 : 0.5 + (0.16 + 0.1 * Math.sin(b)) * Math.cos(p * k);
        const L = s() - 0.5;
        r.strokeStyle =
          m % 3 ? (h ? "#ff9862" : "#73c9ff") : i ? "#b2bdff" : "#f98abc";
        r.globalAlpha = 0.05 + s() * 0.18;
        r.lineWidth = 0.45 + s() * 1.25;
        r.beginPath();
        for (let H = 0; H <= 64; H++) {
          const A = k + I * (H / 64 - 0.5);
          const D =
            420 *
              (B +
                0.18 * L +
                0.07 * Math.sin(7 * A + b) +
                0.035 * Math.sin(17 * A + b)) +
            s() * 5;
          const O = A + (M * D) / 260;
          r.lineTo(D * Math.cos(O), D * Math.sin(O));
        }
        r.stroke();
      }
      r.globalAlpha = 1;
    }
    if (n === "Stellar nursery") {
      for (let h = 0; h < 14; h++) {
        const m = b + ge * s(),
          k = 80 + s() * 185;
        de(r, k * Math.cos(m), k * Math.sin(m), 1 + 2.4 * s(), "#ffce97");
      }
    }
    _(r, 0, 0, 100, t ? "#ffc074ce" : "#70aeff80");
    if (i) {
      r.globalCompositeOperation = "source-over";
      for (let h = 0; h < 400; h++) {
        if (h % 100 === 0) yield l;
        const m = (s() - 0.5) * 630;
        _(r, m, Math.sin(m * 0.027) * 26 + 55 * s(), s() * 94, "#01020ad6");
      }
    } else de(r, 0, 0, 5, "#cfeaff");
    return l;
  }
  function we(e, n, t, a) {
    e.save();
    e.globalCompositeOperation = "lighter";
    _(e, 0, 0, n * 6, t + "30");
    _(e, 0, 0, n * 2.4, t + "aa");
    const i = e.createRadialGradient(0, 0, 0, 0, 0, n);
    i.addColorStop(0, "#ffffff");
    i.addColorStop(0.75, "#fff3db");
    i.addColorStop(1, t);
    e.fillStyle = i;
    e.beginPath();
    e.arc(0, 0, n, 0, ge);
    e.fill();
    e.rotate(a);
    const c = V(42);
    for (let l = 0; l < 200; l++) {
      e.rotate(ge / 200);
      e.fillStyle = t + "4a";
      e.fillRect(n * 0.96, -0.4, n * (0.1 + c() ** 5 * 0.75), 0.9);
    }
    e.restore();
  }
  function gt(e, n = 128) {
    function t(u) {
      const h = document.createElement("canvas");
      h.width = 8 * n;
      h.height = u;
      const m = h.getContext("2d");
      m.translate(4 * n, u / 2);
      return m;
    }
    const a = t(2 * n),
      i = t(2 * n),
      c = t(4 * n);
    let l = a;
    c.globalCompositeOperation = "lighter";
    l.globalCompositeOperation = "lighter";
    const r = V(e);
    const s = e % 3 === 0 ? "#d1efff" : "#ffe4b6";
    const p = e % 3 === 0 ? "#558fff" : e % 3 === 1 ? "#ff791c" : "#ff567a";
    for (let u = 0; u < 380; u++) {
      const h = r(),
        m = n * (1.05 + h * 2.6);
      const k = (1 - h) ** 3;
      l.strokeStyle = h < 0.12 ? s : p;
      l.lineWidth = 0.4 + r() * n * 0.008;
      l.globalAlpha = k * 0.17;
      l.beginPath();
      l.ellipse(0, 0, m, m * 0.12, 0, Math.PI, ge);
      l.stroke();
      c.lineWidth = l.lineWidth;
      c.strokeStyle = l.strokeStyle;
      c.globalAlpha = l.globalAlpha;
      c.beginPath();
      c.ellipse(
        0,
        0,
        n * (1.03 + h * 0.76),
        n * (1.02 + h * 0.62),
        0,
        Math.PI,
        ge,
      );
      c.stroke();
    }
    l = c;
    l.globalAlpha = 1;
    l.globalCompositeOperation = "source-over";
    l.fillStyle = "#000";
    l.strokeStyle = "#ffca8a";
    l.lineWidth = 1;
    l.beginPath();
    l.arc(0, 0, n, 0, ge);
    l.fill();
    l.stroke();
    l = i;
    l.globalCompositeOperation = "lighter";
    const b = [];
    for (let u = 0; u < 360; u++) {
      const h = r(),
        m = n * (1.05 + h * 2.6);
      l.strokeStyle = h < 0.15 ? s : p;
      l.globalAlpha = (1 - h) ** 2 * 0.19;
      l.lineWidth = 0.4 + r() * n * 0.012;
      l.beginPath();
      l.ellipse(0, 0, m, m * 0.12, 0, 0, Math.PI);
      l.stroke();
      b.push({
        orbit: m,
        offset: r() * Math.PI,
        speed: 1 / (0.15 + h),
        alpha: l.globalAlpha,
      });
    }
    const M = document.createElement("canvas");
    M.width = M.height = 48;
    _(M.getContext("2d"), 24, 24, 24, p);
    return (u, h, m, k) => {
      u.save();
      u.rotate(-0.24 + k * 0.3 + ((e % 17) - 6) * 0.045);
      u.scale(h / n, h / n);
      _(u, 0, 0, n * 3.8, "#ff762060");
      const I = 1 + 0.375 * Math.sin(k);
      u.globalCompositeOperation = "lighter";
      u.drawImage(a.canvas, -4 * n, -n * I, 8 * n, 2 * n * I);
      u.globalCompositeOperation = "source-over";
      u.drawImage(c.canvas, -4 * n, -2 * n);
      u.globalCompositeOperation = "lighter";
      u.drawImage(i.canvas, -4 * n, -n * I, 8 * n, 2 * n * I);
      const B = n * 0.15;
      for (const { orbit: L, offset: H, speed: A, alpha: D } of b) {
        const O = (H + m * A) % Math.PI;
        u.globalAlpha = D;
        u.drawImage(
          M,
          L * Math.cos(O) - B,
          L * 0.12 * I * Math.sin(O) - B,
          2 * B,
          2 * B,
        );
      }
      u.restore();
    };
  }
  function $t(e, n) {
    const t = document.createElement("canvas");
    t.width = 1024;
    t.height = 192;
    const a = t.getContext("2d");
    const i = V(n);
    const c = 42 + Math.floor(i() * 75);
    const l = 1.15 + i() * 0.13;
    const r = 135 + i() * 52;
    a.translate(512, 0);
    for (let s = 0; s < 210; s++) {
      if (Math.abs(s - c) < 6 || s === 115 || s === 129) continue;
      const p = l + ((1.99 - l) * s) / 210;
      a.strokeStyle = s % 3 ? e : "#fff1db";
      a.globalAlpha = (0.14 + i() * 0.65) * (s < r ? 1 : 0.35);
      a.lineWidth = 1.02;
      a.beginPath();
      a.ellipse(0, 0, 256 * p, 96 * p, 0, 0, Math.PI);
      a.stroke();
    }
    return t;
  }
  function Gt(e, n, t, a, i, c, l, r, s) {
    e.save();
    e.rotate(-0.26 + l * 0.35 + ((s % 31) - 15) * 0.018);
    _(e, 0, 0, t * 1.33, i + "99");
    const p = 0.12 + 0.21 * Math.abs(Math.sin(0.56 + l));
    if (a) {
      e.save();
      e.scale(1, -1);
      e.drawImage(a, -2 * t, 0, 4 * t, 2 * t * p);
      e.restore();
    }
    e.drawImage(n, -t, -t, t * 2, t * 2);
    e.save();
    e.shadowBlur = 12;
    e.shadowColor = i;
    e.strokeStyle = "#f1fbffab";
    e.lineWidth = t * 0.007;
    e.beginPath();
    e.arc(0, 0, t, 2.57, 5);
    e.stroke();
    e.restore();
    if (a) {
      e.save();
      e.beginPath();
      e.arc(0, 0, t, 0, ge);
      e.clip();
      e.strokeStyle = "#01030b55";
      e.lineWidth = t * 0.085;
      e.beginPath();
      e.ellipse(0, t * 0.17, t * 1.56, t * 1.56 * p, 0, 0, Math.PI);
      e.stroke();
      e.restore();
      e.drawImage(a, -2 * t, 0, 4 * t, 2 * t * p);
    }
    for (let b = 0; b < r; b++) {
      const M = c / (1 + b * 0.6) + b * 2.4 + (s % 628) * 0.01;
      const u = t * (0.043 + ((s >>> (b * 6)) & 63) * 0.0008);
      const h = Math.cos(M) * t * (1.32 + b * 0.23),
        m = Math.sin(M) * t * (0.53 + b * 0.23);
      if (m > 0 || Math.abs(h) > 1.08 * t) {
        const k = e.createRadialGradient(
          h - u * 0.5,
          m - u * 0.375,
          0,
          h,
          m,
          u,
        );
        k.addColorStop(0, "#fff4d7");
        k.addColorStop(1, "#080a18");
        e.fillStyle = k;
        e.beginPath();
        e.arc(h, m, u, 0, ge);
        e.fill();
      }
    }
    e.restore();
  }

  // web/ts/stardust.ts
  var cn = `#version 300 es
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
  var fn = `#version 300 es
precision highp float;
in vec3 flux;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  color=vec4(flux*(exp(-6.*d)+.07*exp(-2.*d)),1.);
}`;
  function Dt(e, n) {
    const t = e.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    if (!t) return;
    const a = t.createProgram(),
      i = t.createBuffer();
    const c = () => {
      t.deleteBuffer(i);
      t.deleteProgram(a);
    };
    if (!a || !i) return c();
    for (const [u, h] of [
      [t.VERTEX_SHADER, cn],
      [t.FRAGMENT_SHADER, fn],
    ]) {
      const m = t.createShader(u);
      if (!m) {
        c();
        return;
      }
      t.shaderSource(m, h);
      t.compileShader(m);
      t.attachShader(a, m);
      t.deleteShader(m);
    }
    t.linkProgram(a);
    if (!t.getProgramParameter(a, t.LINK_STATUS)) {
      console.warn(t.getProgramInfoLog(a));
      c();
      return;
    }
    t.useProgram(a);
    t.bindBuffer(t.ARRAY_BUFFER, i);
    const l = new Float32Array(n * 7);
    const r = (u) => {
      const h = u.shape === "Elliptical" || u.shape === "Lenticular";
      const m = u.shape === "Irregular" || u.shape === "Dwarf";
      const k = V(71 + u.seed);
      for (let I = 0; I < n; I++) {
        const B = I % 13 === 0,
          L = I % 5 === 0;
        const H = B ? 1.55 * k() : L ? k() ** 2 * 0.24 : k() ** 1.25;
        const A = h || B || L ? 6.28 : m ? 2.5 : 0.16 + 0.45 * k();
        const D =
          Math.PI * (I % 2) -
          1 -
          Math.log(1 + 10 * H) * 3.8 +
          A * (k() + k() + k() - 1.5);
        const O =
          (k() + k() + k() - 1.5) * (B ? 0.78 : L ? 0.18 : h ? 0.57 : 0.04);
        const Q = L || k() < (h ? 0.82 : 0.24),
          Z = !Q && k() < 0.09;
        const se = k() ** 6;
        const U = I * 7;
        l[U] = H * Math.cos(D);
        l[U + 1] =
          H *
          Math.sin(D) *
          (u.shape === "Barred spiral" && H < 0.26 ? 0.35 : 1);
        l[U + 2] = O;
        l[U + 3] = Q || Z ? 1 : 0.49;
        l[U + 4] = Q ? 0.73 : Z ? 0.36 : 0.69;
        l[U + 5] = Q ? 0.4 : Z ? 0.58 : 1;
        l[U + 6] = 0.55 + se * 2.6 + (I % 733 === 0 ? 5 : 0);
      }
      t.bufferData(t.ARRAY_BUFFER, l, t.STATIC_DRAW);
    };
    for (let u = 0; u < 3; u++) {
      t.vertexAttribPointer(u, u === 2 ? 1 : 3, t.FLOAT, false, 28, u * 12);
      t.enableVertexAttribArray(u);
    }
    t.enable(t.BLEND);
    t.blendFunc(t.ONE, t.ONE);
    const s = (u) => t.getUniformLocation(a, u);
    const p = s("size"),
      b = s("origin");
    const M = [
      "radius",
      "pitch",
      "turn",
      "roll",
      "zoom",
      "exposure",
      "time",
    ].map(s);
    return {
      dispose: c,
      populate: r,
      draw(u, h, m, k, I, B, L, H, A, D, O) {
        t.viewport(0, 0, e.width, e.height);
        t.clear(t.COLOR_BUFFER_BIT);
        if (D <= 0) return;
        t.uniform2f(p, u, h);
        t.uniform2f(b, m, k);
        [I, B, L, H, A, D, O].forEach((Q, Z) => t.uniform1f(M[Z], Q));
        t.drawArrays(t.POINTS, 0, n);
      },
    };
  }

  // web/ts/planet-gpu.ts
  var un = `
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
  async function Ft(e) {
    if (!navigator.gpu) return;
    const n = document.createElement("canvas");
    const t = n.getContext("webgpu");
    if (!t) return;
    const a = await navigator.gpu.requestAdapter({
      powerPreference: "low-power",
    });
    if (!a || a.info?.isFallbackAdapter) return;
    const i = await a.requestDevice();
    try {
      let k = function () {
          u?.destroy();
          h = undefined;
          M = u = undefined;
        },
        I = function () {
          if (m) return;
          m = true;
          k();
          t.unconfigure();
          i.destroy();
        },
        B = function () {
          if (m) return;
          I();
          e();
        };
      const c = navigator.gpu.getPreferredCanvasFormat();
      const l = i.createShaderModule({ code: un });
      const r = await i.createRenderPipelineAsync({
        layout: "auto",
        vertex: { module: l, entryPoint: "vertex" },
        fragment: {
          module: l,
          entryPoint: "fragment",
          targets: [{ format: c }],
        },
      });
      t.configure({ device: i, format: c, alphaMode: "premultiplied" });
      const s = i.createBuffer({
        size: 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const p = i.createSampler({
        addressModeU: "repeat",
        minFilter: "linear",
        magFilter: "linear",
      });
      const b = new Float32Array(1);
      let M, u, h;
      let m = false;
      i.lost.then(B);
      i.onuncapturederror = B;
      return {
        dispose: I,
        clear: k,
        draw(L, H) {
          if (m) return;
          try {
            if (L !== M) {
              k();
              M = L;
              if (n.width !== L.size) n.width = n.height = L.size;
              const O = { width: L.columns, height: L.size };
              u = i.createTexture({
                size: O,
                format: "rgba8unorm",
                usage:
                  GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
              });
              i.queue.writeTexture(
                { texture: u },
                L.pixels,
                { bytesPerRow: L.columns * 4 },
                O,
              );
              h = i.createBindGroup({
                layout: r.getBindGroupLayout(0),
                entries: [
                  { binding: 0, resource: u.createView() },
                  { binding: 1, resource: p },
                  { binding: 2, resource: { buffer: s } },
                ],
              });
            }
            b[0] = (H / (2 * Math.PI)) % 1;
            i.queue.writeBuffer(s, 0, b);
            const A = i.createCommandEncoder();
            const D = A.beginRenderPass({
              colorAttachments: [
                {
                  view: t.getCurrentTexture().createView(),
                  loadOp: "clear",
                  storeOp: "store",
                  clearValue: [0, 0, 0, 0],
                },
              ],
            });
            D.setPipeline(r);
            D.setBindGroup(0, h);
            D.draw(3);
            D.end();
            i.queue.submit([A.finish()]);
            return n;
          } catch {
            B();
            return;
          }
        },
      };
    } catch {
      i.destroy();
      return;
    }
  }

  // web/ts/universe.ts
  function xe(e) {
    let n = 2166136261;
    for (let t = 0; t < e.length; t++)
      n = Math.imul(n ^ e.charCodeAt(t), 16777619);
    n = Math.imul(n ^ (n >>> 16), 2146121005);
    n = Math.imul(n ^ (n >>> 15), 2221713035);
    return (n ^ (n >>> 16)) >>> 0;
  }
  var tt = 2 * Math.PI;
  var nt = (e, n) => n[Math.floor(e() * n.length)];
  var dn = [
    "Spiral",
    "Interacting",
    "Elliptical",
    "Barred spiral",
    "Irregular",
    "Lenticular",
    "Dwarf",
  ];
  var mn = [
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
  var Ht = [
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
  function Ut(e, n) {
    const t = `${e}:${n}`;
    const a = 5;
    const i = V(xe("position/" + t));
    const c = [];
    for (let l = 0; l < a; l++) {
      let r = 0,
        s = 0,
        p = -1;
      for (let b = 0; b < 24; b++) {
        const M = e + (i() - 0.5) * (l < 3 ? 0.58 : 0.84);
        const u = n + (i() - 0.5) * (l < 3 ? 0.36 : 0.54);
        if (b > 0 && u - n < -0.16 && Math.abs(M - e) > 0.29) continue;
        let h = Infinity;
        for (const m of c) h = Math.min(h, (m.x - M) ** 2 + (m.y - u) ** 2);
        if (h > p) {
          r = M;
          s = u;
          p = h;
        }
      }
      c.push(pn(e, n, l, r, s));
    }
    return c;
  }
  function pn(e, n, t, a, i) {
    const c = (((e + (t % 2 ? 2 : -2) * n) % 5) + 5) % 5;
    const l = c * 5 + t;
    const [r, s] = Ht[l];
    const p = `${e}:${n}:${t}`,
      b = xe(`galaxy/${l}`),
      M = V(b);
    const u = mn[l];
    const h = dn[r];
    const m = t < 3;
    return {
      address: p,
      design: l,
      accent: s,
      seed: b,
      shape: h,
      major: m,
      x: e === 0 && n === 0 && u ? u.x : a,
      y: e === 0 && n === 0 && u ? u.y : i,
      z: u?.z ?? (m ? 2.8 : 4) + M() * 2,
      roll: u?.roll ?? tt * M(),
      pitch: u?.pitch ?? 0.26 + M() * 1.14,
      r: m ? (u?.r ?? 0.11 + 0.075 * M()) : 0.046 + 0.03 * M(),
      name: u?.name ?? `V–${40 + l}`,
    };
  }
  function bt(e, n, t) {
    return Ut(e, n)[t];
  }
  function zt() {
    const e = new Map();
    let n = NaN,
      t = NaN,
      a = [];
    return (i, c) => {
      const l = Math.round(i),
        r = Math.round(c);
      if (l === n && r === t) return a;
      n = l;
      t = r;
      const s = new Set();
      a = [];
      for (let p = -2; p <= 2; p++)
        for (let b = -2; b <= 2; b++) {
          const M = l + b,
            u = r + p;
          const h = `${M}:${u}`;
          s.add(h);
          let m = e.get(h);
          if (!m) {
            m = Ut(M, u);
            e.set(h, m);
          }
          a.push(...m);
        }
      for (const p of e.keys()) if (!s.has(p)) e.delete(p);
      return a;
    };
  }
  var hn = [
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
  function Ne(e, n = 0.5, t) {
    const a = V(e);
    const i =
      t ??
      nt(a, n < 0.3 ? [0, 2, 6] : n > 0.7 ? [1, 4, 5, 7] : [1, 2, 3, 6, 8]);
    const [c, l] = hn[i];
    const r = i % 3 === 1;
    const s = a() < (r ? 0.62 : 0.07);
    return {
      seed: e,
      kind: i,
      color: l,
      ringed: s,
      type: c,
      moons: Math.floor(a() * (r ? 4 : 3)),
      size: (r ? 13 : 8) + a() * 3,
    };
  }
  var Ot = [
    ["Red dwarf", "#ff935e", 0.034],
    ["Amber dwarf", "#ffbf75", 0.049],
    ["Yellow dwarf", "#ffe2a8", 0.054],
    ["Blue giant", "#96ceff", 0.073],
    ["White dwarf", "#e1edff", 0.026],
    ["Red giant", "#ff744f", 0.085],
  ];
  var gn = [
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
  var bn = [0, 3, 1, 2, 8, 4, 6, 7, 5];
  function We(e, n) {
    if (n !== 0 && n !== 1) throw new RangeError("Unknown stellar region");
    const t = e.design === 0 ? "0:0:0" : `galaxy/${e.design}`;
    const a = xe(`${t}/region/${n}`);
    const i = e.design === 0 && n === 0;
    const c = e.design % 4 === 0 ? 3 : 2;
    const l = Array.from({ length: n === 0 ? c : 4 - c }, (u, h) => {
      const m = `${t}/${n}/${h}`;
      const k = V(xe(m));
      const I = nt(
        k,
        e.shape === "Elliptical"
          ? [0, 0, 1, 2, 4, 5]
          : [0, 0, 0, 1, 1, 2, 3, 4, 5],
      );
      const [B, L, H] = Ot[I];
      const A = Number(Ht[e.design][2][n * c + h]);
      const D = new Set();
      const O = Array.from({ length: A }, (Q, Z) => {
        const se = xe(`${m}/${Z}`);
        const U = (Z + 0.5) / A;
        let ae = Ne(se, U, i ? bn[h * 3 + Z] : undefined);
        for (let be = 1; !i && be <= 6 && D.has(ae.kind); be++)
          ae = Ne(xe(`${m}/${Z}/${be}`), U);
        D.add(ae.kind);
        return ae;
      });
      return {
        type: B,
        color: L,
        radius: H,
        worlds: O,
        binary: i ? h === 1 : k() < 0.32,
        belt: k() < 0.52,
        phase: k() * tt,
      };
    });
    const r = [
      "Nebula",
      "Star cluster",
      "Reflection nebula",
      "Stellar nursery",
      "Comet",
      "Planetary nebula",
      "Dark nebula",
      "Rogue planet",
    ];
    const s = V(xe(`${t}/sights`));
    const p =
      e.design === 0
        ? ["Black hole", "Nebula", "Star cluster", "Comet", "Rogue planet"]
        : [];
    if (e.design % 4 !== 0)
      p.push(["Black hole", "Pulsar", "Supernova remnant"][e.design % 3]);
    while (p.length < 5) p.push(r.splice(Math.floor(s() * r.length), 1)[0]);
    const b = e.design % 2 === 0 ? 3 : 2;
    const M = n === 0 ? p.slice(0, b) : p.slice(b);
    return { galaxy: e, number: n, seed: a, systems: l, sights: M };
  }
  function Nt(e) {
    const n = xe(`work/${e}`),
      t = V(n);
    const a = t() < 0.5 ? 0 : Math.floor(1 + t() ** 3 * 64);
    const i = Math.round((t() * 2 - 1) * a),
      c = Math.round((t() * 2 - 1) * a);
    const l = Math.floor(t() * (a ? 5 : 3));
    const r = `${i}:${c}:${l}`;
    const s = Ne(n, t());
    const p = nt(t, [
      "Star",
      "Binary",
      "Spiral galaxy",
      "Ringed planet",
      "World",
      ...gn,
    ]);
    const b = nt(t, Ot)[1];
    return {
      seed: n,
      type: p,
      address: r,
      col: i,
      row: c,
      slot: l,
      body: s,
      color: b,
      angle: t() * tt,
      radius: 0.21 + 0.49 * t(),
      phase: t() * tt,
    };
  }
  function Wt(e, n, t) {
    const a = [];
    const i = (l) => {
      const { angle: r, radius: s } = n[l];
      return { x: Math.cos(r) * s, y: Math.sin(r) * s };
    };
    const c = [];
    for (const l of e) {
      if (l === t) continue;
      const r = i(l);
      let s = 0,
        p = Infinity;
      c.forEach((b, M) => {
        const u = (r.x - b.x) ** 2 + (r.y - b.y) ** 2;
        if (u < p) {
          s = M;
          p = u;
        }
      });
      if (a.length >= 10 || (e.length > 10 && p < 0.2 ** 2)) a[s].push(l);
      else {
        a.push([l]);
        c.push(r);
      }
    }
    if (t !== undefined && e.includes(t)) a.unshift([t]);
    return a;
  }

  // web/ts/cosmos.ts
  var Te = Math.PI * 2;
  var Re = {
    level: "opening",
    region: We(bt(0, 0, 0), 0),
    system: 0,
    index: 0,
    turn: 0,
    tilt: 0,
    zoom: 1,
    time: 0,
  };
  var Ie = document.querySelector("main");
  var ie = document.querySelector("#space");
  var pe = document.querySelector("#dust");
  var Le = document.querySelector("h1");
  var ne = (e) => document.querySelector("#" + e);
  var _e = ne("explore");
  var je = ne("back");
  var Ve = ne("motion");
  var _t = ne("expand");
  var Ye = document.querySelector("#guide");
  var ye = document.querySelector("#collection");
  var Ce = document.querySelector("#objects");
  var ot = matchMedia("(prefers-reduced-motion: reduce)");
  var he = [...document.querySelectorAll(".catalog button")].map((e, n) => {
    e.dataset.index = String(n);
    const t = Nt(e.dataset.work);
    e.dataset.object = t.type;
    return { link: e, ...t };
  });
  var Xe = new Map();
  he.forEach((e, n) => {
    const t = e.address;
    if (!Xe.has(t)) Xe.set(t, []);
    Xe.get(t).push(n);
  });
  function jt(e) {
    const { col: n, row: t, slot: a } = he[e];
    return We(bt(n, t, a), 0);
  }
  var Vt = new WeakMap();
  function Yt(e) {
    if (e.region.number !== 0) return [];
    let n = Vt.get(e);
    if (!n) {
      n = Wt(Xe.get(e.region.galaxy.address) ?? [], he, e.located);
      Vt.set(e, n);
    }
    return n;
  }
  function yt(e, n) {
    return `${e.region.galaxy.name} ${e.region.number + 1}${"ABCDE"[n]}`;
  }
  function Xt(e, n) {
    return `${yt(e, e.system)} ${"bcdefg"[n]}`;
  }
  async function yn(e) {
    let n = 0,
      t = 0,
      a = 0,
      i;
    let c = await pt(160);
    let l = await mt(160);
    const r = document.createElement("canvas");
    r.width = r.height = 768;
    const s = r.getContext("2d");
    s.globalCompositeOperation = "lighter";
    for (const o of [384, 270, 161, 90, 48, 24]) _(s, 384, 384, o, "#ffe0aa48");
    const p = V(36);
    for (let o = 0; o < 16000; o++) {
      const d = p() * Te,
        f = p() ** 1.6 * 372;
      s.fillStyle = o % 4 ? "#ffcb7b50" : "#accaff60";
      s.fillRect(384 + f * Math.cos(d), 384 + f * Math.sin(d), 1, 1);
    }
    function b(o) {
      const d = document.createElement("canvas");
      d.width = d.height = 64;
      const f = d.getContext("2d");
      f.imageSmoothingQuality = "high";
      f.drawImage(o, 0, 0, 64, 64);
      return d;
    }
    const M = b(c),
      u = b(r);
    const h = document.createElement("canvas");
    h.width = h.height = 256;
    const m = h.getContext("2d");
    m.translate(128, 128);
    gt(397, 32)(m, 32, 0, 0);
    const k = new WeakMap();
    const I = new WeakMap();
    let B;
    let L;
    const H = new WeakMap();
    let A,
      D = false,
      O = false;
    function Q() {
      if (D) return;
      D = true;
      Ft(() => {
        A = undefined;
        oe();
      })
        .then((o) => {
          if (O) o?.dispose();
          else if (o) {
            A = o;
            oe();
          }
        })
        .catch(() => {});
    }
    const Z = new WeakMap();
    let se = ot.matches,
      U = 0,
      ae = 0,
      be = 0;
    const ue = Lt();
    let le = 0;
    let y = { ...Re },
      ee = 0;
    const ve = [];
    let fe = [],
      Ke = [];
    let te;
    const Qt = At(Ie, _t);
    function oe() {
      if (!O && !U && !document.hidden && !Ye.open && !ye?.open)
        U = requestAnimationFrame(on);
    }
    function vt() {
      if (y.level === "galaxy") L = y.region.galaxy;
      if (!L) return;
      B ??= Dt(pe, a < 600 ? 12000 : 26000);
      B?.populate(L);
      Ie.dataset.graphics = B ? "webgl2" : "canvas";
      pe.hidden = !B;
      oe();
    }
    function $e() {
      n = ie.clientWidth;
      t = ie.clientHeight;
      a = Math.min(n, t);
      if (!n || !t) return;
      const {
        width: o,
        height: d,
        bytes: f,
      } = It(n, t, devicePixelRatio, ue.quality);
      if (!i || ie.width !== o || ie.height !== d) {
        ie.width = pe.width = o;
        ie.height = pe.height = d;
        i = Et(o, d);
        ie.dataset.surfaceBytes = String(f);
      }
      e.setTransform(o / n, 0, 0, d / t, 0, 0);
      oe();
    }
    function rt(o, d, f) {
      const g = fe[o];
      if (!g) return;
      Ke[o] = { x: d, y: f };
      Mt(g, d, f);
    }
    function Mt(o, d, f) {
      const g = `${Math.round(d)}px`,
        v = `${Math.round(f)}px`;
      if (o.style.left !== g) o.style.left = g;
      if (o.style.top !== v) o.style.top = v;
      o.toggleAttribute("data-above", f > t * 0.64);
    }
    function ke(o, d, f, g, v, T, E, P = c) {
      e.save();
      e.translate(o, d);
      e.rotate(T);
      e.scale(1, Math.cos(v));
      e.rotate(g);
      e.globalCompositeOperation = "lighter";
      e.globalAlpha *= E;
      e.drawImage(P, -f, -f, 2 * f, 2 * f);
      e.restore();
    }
    function wt(o, d = 1) {
      e.save();
      e.globalAlpha = d;
      const f = n / 2,
        g = t / 2;
      const v = Math.max(n, t) * 2.6 * o.zoom;
      const { galaxy: T, systems: E, sights: P } = o.region;
      const C = (t > n ? -0.48 : 0.12) + T.roll + o.region.number * 0.71;
      const S = re(1.17 + o.tilt * 0.35, 0.6, 1.48);
      const w = o.turn + o.time * 0.012 + (o.region.seed % 628) * 0.01;
      const G = Math.max(n, t) * 0.74;
      const R = n * 0.5 + G * Math.cos(C) + a * 0.11 * Math.sin(w),
        F = t * 0.5 + G * Math.sin(C) + o.tilt * a * 0.2;
      ke(R, F, v, w, S, C, 0.49, T.shape === "Elliptical" ? r : c);
      e.save();
      e.globalCompositeOperation = "lighter";
      _(
        e,
        f + Math.cos(C) * a * 0.38,
        g + Math.sin(C) * a * 0.38,
        a * 0.92,
        T.accent + "38",
      );
      e.globalAlpha *= 0.63;
      e.drawImage(
        l,
        -n * 0.25 + a * 0.1 * Math.sin(w),
        -t * 0.25 + a * 0.12 * o.tilt,
        n * 1.5,
        t * 1.5,
      );
      e.restore();
      const Y = e.getTransform();
      const J = (Math.hypot(Y.a, Y.b) * n) / ie.width;
      B?.draw(
        n,
        t,
        R * J + (Y.e * n) / ie.width,
        F * J + (Y.f * t) / ie.height,
        v * J,
        S,
        w,
        C,
        2.8 * o.zoom * J,
        0.62,
        o.time,
      );
      const x = Math.min(n * 0.343, t * 0.61) * re(o.zoom, 0.77, 1.12);
      const z = Math.min(t * 0.247, n * 0.46) * re(o.zoom, 0.8, 1.12);
      function N(q, j) {
        const ce = q + w;
        return {
          x: f + x * Math.cos(ce) * j,
          y:
            g +
            z *
              (Math.sin(ce) * (0.78 + 0.35 * Math.cos(S)) -
                0.15 * Math.cos(ce)) *
              j,
        };
      }
      const K = E.length + P.length;
      for (let q = 0; q < K; q++) {
        const j = N(
          (Te * q) / K,
          0.88 + 0.09 * Math.sin(q * 3.7 + o.region.seed),
        );
        if (o === y) rt(q, j.x, j.y);
        const ce = P[q - E.length];
        if (ce === "Black hole") {
          e.save();
          e.translate(j.x, j.y);
          e.rotate(o.tilt * 0.3);
          e.drawImage(h, -36, -36, 72, 72);
          e.restore();
        } else {
          if (ce) _(e, j.x, j.y, 30, q % 2 ? "#7eeeff88" : "#ffaa8077");
          de(e, j.x, j.y, ce ? 1.9 : 3.1, E[q]?.color ?? "#aadfff");
          if (E[q]?.binary) de(e, j.x + 7, j.y - 5, 1.8, "#ffe5b2");
        }
      }
      Yt(o).forEach((q, j) => {
        const ce = q[0];
        const me = he[ce];
        const W = N(me.angle, me.radius);
        if (o === y) {
          let X = W;
          for (
            let Se = 1;
            Se <= 48 &&
            Ke.some(
              (Oe, Je) =>
                Je < K + j && (Oe.x - X.x) ** 2 + (Oe.y - X.y) ** 2 < 32 ** 2,
            );
            Se++
          ) {
            const Oe = Se * 2.4,
              Je = 14 * Math.sqrt(Se);
            X = {
              x: re(W.x + Je * Math.cos(Oe), 25, n - 25),
              y: re(W.y + Je * Math.sin(Oe), 55, t - 65),
            };
          }
          if (X !== W) {
            e.strokeStyle = "#ffdf974d";
            e.lineWidth = 1;
            e.beginPath();
            e.moveTo(W.x, W.y);
            e.lineTo(X.x, X.y);
            e.stroke();
            _(e, X.x, X.y, 6, "#ffda81");
          }
          rt(K + j, X.x, X.y);
        }
        if (q.length > 1) {
          _(e, W.x, W.y, 24, "#ffda8177");
          for (let X = 0; X < Math.min(q.length, 8); X++)
            de(
              e,
              W.x + Math.cos(X * 2.4) * X,
              W.y + Math.sin(X * 2.4) * X,
              1.4,
              "#fff1cc",
            );
        } else if (me.type === "Spiral galaxy")
          ke(W.x, W.y, 21, me.phase, 0.8, -0.52, 1, M);
        else if (me.type === "Black hole")
          e.drawImage(h, W.x - 18, W.y - 18, 36, 36);
        else {
          _(e, W.x, W.y, 14, me.color + "62");
          de(e, W.x, W.y, 1.55, me.color);
          if (me.type === "Binary") de(e, W.x + 5, W.y - 4, 1, "#fff1cc");
        }
      });
      e.restore();
    }
    const Jt = zt();
    const qe = new Map();
    const at = new Set();
    let Ge;
    const lt = document.querySelector("#level");
    const De = V(185);
    const Zt = Array.from({ length: 180 }, () => ({
      x: De(),
      y: De(),
      z: 0.35 + 4.8 * De(),
      r: 0.003 + 0.042 * De() ** 5,
      light: 0.19 + 0.75 * De(),
    }));
    function en(o, d, f) {
      let g = qe.get(o.address);
      if (!g) {
        g = document.createElement("button");
        g.className = "target";
        g.dataset.address = o.address;
        g.dataset.shape = o.shape;
        g.toggleAttribute("data-published", Xe.has(o.address));
        g.toggleAttribute("data-faint", !o.major);
        const v = document.createElement("span");
        v.textContent = o.name;
        v.dataset.shape = ` · ${o.shape}`;
        g.setAttribute("aria-label", `${o.name} · ${o.shape}`);
        g.append(v);
        const T = g.style;
        g.onclick = () =>
          Me("galaxy", 0, -1, o, {
            x: parseFloat(T.left),
            y: parseFloat(T.top),
          });
        Ce.append(g);
        qe.set(o.address, g);
      }
      Mt(g, d, f);
    }
    function it(o, d = o.level === "opening" ? -1.25 : 1, f, g = 0) {
      const v = o.turn + 0.008 * Math.sin(o.time * 0.024),
        T = o.tilt + 0.006 * Math.sin(o.time * 0.019);
      const E = f ? f.x - v : 0,
        P = f ? f.y - T : 0;
      const C = d + g * ((f?.z ?? 1) - d - 0.065);
      const S = v + E * (1 - (1 - g) ** 2),
        w = T + P * (1 - (1 - g) ** 2);
      const G = o.zoom;
      const R = o === y && o.level === "field" && !f;
      at.clear();
      e.save();
      e.globalCompositeOperation = "lighter";
      const F = Math.max(n, t) * (1.32 + 0.11 * C);
      e.globalAlpha = 0.82;
      const Y = (n - F) / 2 - S * n * 0.33,
        J = (t - F) / 2 - w * t * 0.33;
      for (let x = Y - Math.ceil(Y / F) * F; x < n; x += F)
        for (let z = J - Math.ceil(J / F) * F; z < t; z += F)
          e.drawImage(l, x, z, F, F);
      e.restore();
      for (const x of Zt) {
        if (x.z - C < 0.09) continue;
        const z = x.x - (S * 0.48) / x.z,
          N = x.y - (w * 0.48) / x.z;
        const K = (Math.sqrt(G) * x.z) / (x.z - C);
        const q = n * (0.5 + (z - Math.round(z)) * K),
          j = t * (0.5 + (N - Math.round(N)) * K);
        if (q < 0 || q > n || j < 0 || j > t) continue;
        e.globalAlpha = x.light;
        const ce = re(a * x.r * 0.045 * K, 0.45, 2.3);
        if (ce > 1.25) de(e, q, j, ce, x.light > 0.7 ? "#ffe4bd" : "#bbdbff");
        else {
          e.fillStyle = "#d2deff";
          e.fillRect(q, j, ce, ce);
        }
      }
      e.globalAlpha = 1;
      for (const x of Jt(S, w)) {
        if (x.z - C < 0.06) continue;
        const z = (G * (x.z - 1)) / (x.z - C);
        const N = n * (0.5 + (x.x - S) * z),
          K = t * (0.5 + (x.y - w) * z),
          q = a * x.r * z;
        if (N < -q || N > n + q || K < -q || K > t + q) continue;
        const j = x.seed * 0.001 + o.time * 0.006;
        const ce = x.shape === "Elliptical" || x.shape === "Lenticular";
        const me = ce ? (q < 32 ? u : r) : q < 32 ? M : c;
        const W = re(0.76 + C * 0.2, 0.44, 1) * (x.major ? 1 : 0.82);
        if (q > 18) _(e, N, K, q * 0.95, x.accent + "30");
        if (x.shape === "Irregular" || x.shape === "Dwarf") {
          for (let X = 0; X < 7; X++) {
            const Se = j + X * 2.4;
            ke(
              N + q * Math.sin(Se) * 0.37,
              K + q * Math.cos(Se * 2) * 0.24,
              q * (0.28 + 0.04 * X),
              Se,
              0.65,
              x.roll,
              W * 0.63,
              X % 3 ? me : u,
            );
          }
        } else ke(N, K, q, j, x.pitch, x.roll, W, me);
        if (x.shape === "Interacting")
          ke(N + q * 0.33, K - q * 0.14, q * 0.46, 0.3, 1, -0.52, W, me);
        if (x.shape === "Barred spiral" || x.shape === "Lenticular")
          ke(N, K, q * 0.68, 0, 1.37, x.roll, W * 0.85, u);
        if (R && N >= 0 && N < n && K >= 0 && K < t) {
          at.add(x.address);
          en(x, N, K);
        }
      }
      if (R) {
        const x = `${Math.round(o.turn)}  /  ${Math.round(o.tilt)}`;
        if (lt.textContent !== x) lt.textContent = x;
        for (const [z, N] of qe)
          if (!at.has(z)) {
            N.remove();
            qe.delete(z);
          }
        if (Ge && !Ce.inert) {
          qe.get(Ge)?.focus({ preventScroll: true });
          Ge = undefined;
        }
      }
    }
    function tn(o) {
      const d = n / 2,
        f = t * 0.52,
        g = o.turn + o.time * 0.081;
      const v = o.region.systems[o.system];
      const { color: T, worlds: E } = v;
      const P = a * v.radius * Math.sqrt(o.zoom);
      const C = re(0.72 + o.tilt, -1.38, 1.38);
      const S = E.map((R, F) => {
        const Y = 0.49 + (0.51 * (F + 1)) / E.length;
        const J =
          o.turn + (o.time * 0.044) / Y ** 1.5 + (F * Te) / E.length + v.phase;
        const x = Math.min(n * 0.355, t * 0.56) * Y * re(o.zoom, 0.86, 1.09);
        const z =
          Math.min(t * 0.29, n * 0.46) *
          Y *
          Math.cos(C) *
          re(o.zoom, 0.86, 1.09);
        const N = Math.sin(J) * Math.sin(C);
        const K = d + Math.cos(J) * x,
          q = f + Math.sin(J) * z;
        e.strokeStyle = fe[F]?.matches(":hover,:focus-visible")
          ? "#f0d1a270"
          : "#cfdaff24";
        e.beginPath();
        e.ellipse(d, f, x, z, 0, 0, Te);
        e.stroke();
        if (o === y) rt(F, K, q);
        return { body: R, x: K, y: q, z: N };
      });
      const w = V(179);
      e.fillStyle = "#dcc8b98a";
      for (let R = 0; v.belt && R < 650; R++) {
        const F = w() * Te + g * 0.35,
          Y = 0.64 + w() * 0.071;
        e.fillRect(
          d + Math.cos(F) * Math.min(n * 0.355, t * 0.56) * Y,
          f + Math.sin(F) * Math.min(t * 0.29, n * 0.46) * Y * Math.cos(C),
          1,
          1,
        );
      }
      function G({ body: R, x: F, y: Y, z: J }) {
        const { color: x } = R,
          z = R.size * (1 + J * 0.21);
        e.save();
        e.translate(F, Y);
        e.rotate(Math.atan2(f - Y, d - F));
        _(e, 0, 0, z * 2.3, x + "75");
        const N = e.createRadialGradient(z * 0.77, 0, 0, z * 0.46, 0, z * 1.2);
        N.addColorStop(0, "white");
        N.addColorStop(0.41, x);
        N.addColorStop(1, "#030514");
        e.fillStyle = N;
        e.beginPath();
        e.arc(0, 0, z, 0, Te);
        e.fill();
        if (R.ringed) {
          e.strokeStyle = x;
          e.lineWidth = 2;
          e.beginPath();
          e.ellipse(0, 0, z * 1.8, z * 0.24, -0.55, 0, Te);
          e.stroke();
        }
        e.restore();
      }
      S.filter((R) => R.z < 0).forEach(G);
      e.save();
      e.translate(d, f);
      if (v.binary) {
        e.rotate(g);
        e.translate(-P * 0.85, 0);
        we(e, P * 0.72, T, g);
        e.translate(P * 2, 0);
        we(e, P * 0.53, "#ff9955", -g);
      } else we(e, P, T, g);
      e.restore();
      S.filter((R) => R.z >= 0).forEach(G);
    }
    function nn(o) {
      const d = o.level === "work" ? he[o.index] : undefined;
      const f = d?.seed ?? o.region.seed + o.index;
      const g = o.turn + o.time * 0.076 + (d?.phase ?? 0);
      const v = d?.type ?? o.region.sights[o.index];
      const T = o.region.systems[o.system];
      const E = a * o.zoom;
      e.save();
      e.translate(n * 0.5, t * 0.52);
      if (
        o.level === "world" ||
        v === "Ringed planet" ||
        v === "World" ||
        v === "Rogue planet"
      ) {
        const P =
          o.level === "world" ? T.worlds[o.index] : (d?.body ?? Ne(f, 0.92));
        const { kind: C, color: S } = P;
        Q();
        const w = o.level === "world" ? P.ringed : v === "Ringed planet";
        if (!H.has(o))
          H.set(o, {
            texture: Tt(C, S, P.seed, a < 560 ? 320 : 512),
            rings: w ? $t(S, P.seed) : undefined,
          });
        const { texture: G, rings: R } = H.get(o);
        const F = E * (w ? 0.221 : 0.3);
        e.save();
        e.translate(-Math.cos(g) * a * 0.44, -a * 0.15);
        if (o.level === "world" || v !== "Rogue planet")
          we(e, a * 0.023, d?.color ?? T.color, g);
        e.restore();
        const Y = o === y && G.ready ? A?.draw(G.surface, g) : undefined;
        if (o === y) {
          const J = Y ? "webgpu" : "canvas";
          if (ie.dataset.planet !== J) ie.dataset.planet = J;
        }
        Gt(e, Y ?? G.texture(g), F, R, S, g * 2, o.tilt, P.moons, P.seed);
        if (o === y) {
          ie.toggleAttribute("data-refining", !G.ready);
          if (!G.ready) {
            G.refine();
            oe();
          }
        }
      } else if (v === "Star" || v === "Binary") {
        const P = d.color;
        if (v === "Binary") {
          e.rotate(g);
          e.translate(-E * 0.11, 0);
          we(e, E * 0.072, P, g);
          e.translate(E * 0.24, 0);
          we(e, E * 0.048, "#8cbaff", -g);
        } else {
          we(e, E * 0.122, P, g);
          de(e, 0, 0, E * 0.025, P);
        }
      } else if (v === "Spiral galaxy") {
        ke(0, 0, E * 0.81, g, 0.68 + o.tilt * 0.5, -0.42, 1);
      } else if (v === "Pulsar" || v === "Comet") {
        e.rotate(g + 0.4 + (f % 628) * 0.01);
        const P = v === "Pulsar";
        if (!Z.has(o)) Z.set(o, qt(f, P));
        e.translate(P ? 0 : -E * 0.22, 0);
        e.globalCompositeOperation = "lighter";
        if (P) e.globalAlpha = 0.8 + 0.2 * Math.cos(o.time * 2.2);
        for (let C = 0; C < (P ? 2 : 1); C++) {
          e.rotate(P ? Math.PI : 0);
          e.drawImage(Z.get(o), 0, -E * 0.24, E * 0.72, E * 0.48);
        }
        _(e, 0, 0, E * 0.105, "#64f3dfb8");
        de(e, 0, 0, E * 0.013, "#9deeff");
        if (P) we(e, E * 0.053, "#57c4ff", g);
      } else if (v === "Black hole") {
        if (!k.has(o)) k.set(o, gt(f));
        k.get(o)(e, E * 0.153, g, o.tilt);
      } else {
        if (!Z.has(o)) I.set(o, Bt(f, v));
        const P = I.get(o)?.next();
        if (P) {
          Z.set(o, P.value);
          if (P.done) I.delete(o);
          else oe();
        }
        const C = Z.get(o);
        const S = a * 0.65 * o.zoom;
        e.rotate(-0.66 + g * 0.45);
        e.scale(1, Math.cos(o.tilt));
        e.drawImage(C, -S, -S, 2 * S, 2 * S);
      }
      e.restore();
    }
    function st(o) {
      if (o.level === "galaxy") wt(o);
      else if (o.level === "field" || o.level === "opening") it(o);
      else {
        const { galaxy: d, seed: f } = o.region;
        const g = d.roll + 0.12 * o.turn + (f % 7);
        ke(
          n * (0.5 + 0.45 * Math.cos(g)),
          t * (0.5 + 0.39 * Math.sin(g)),
          a * 0.27,
          o.turn * 0.36,
          d.pitch,
          d.roll,
          0.27,
          d.shape === "Elliptical" ? r : c,
        );
        if (o.level === "system") tn(o);
        else nn(o);
      }
    }
    function on(o) {
      U = 0;
      if (!n || !t || document.hidden || Ye.open || ye?.open) return;
      const d = o - ae;
      if (!se || te) {
        oe();
        if (d < (te || o < be || Math.abs(ee) > 0.00001 ? 15 : 31)) return;
        if (ue.sample(d, !!te)) $e();
        if (!te && ie.dataset.planet === "webgpu" && d > 65 && d < 200) {
          if (++le === 16) {
            A?.dispose();
            A = undefined;
          }
        } else le = 0;
      }
      ae = o;
      if (!se) {
        y.time += Math.min(d, 60) / 1000;
        y.turn += ee * Math.min(d, 40);
        ee *= Math.exp(-d / 155);
      }
      const f = y;
      const g = te ? ht(te, o) : 1;
      const v = g * g * (3 - 2 * g);
      const T = Math.sin(f.turn + f.time * 0.011) * 16;
      const E = re(f.tilt, -1.25, 1.25) * 12;
      e.drawImage(i, -24 + T, -24 + E, n + 48, t + 48);
      const P = f.level === "galaxy";
      pe.style.opacity = P ? "1" : "0";
      if (!te || g === 1) st(f);
      else {
        const C = te.previous;
        if (
          (C.level === "opening" && f.level === "field") ||
          (C.level === "field" &&
            (f.level === "opening" || f.level === "field"))
        ) {
          const S = (w, G) => w + (G - w) * v;
          it(
            {
              ...f,
              turn: S(C.turn, f.turn),
              tilt: S(C.tilt, f.tilt),
              time: S(C.time, f.time),
              zoom: S(C.zoom, f.zoom),
            },
            C.level === "field" && f.level === "field"
              ? 1
              : f.level === "field"
                ? S(-1.25, 1)
                : S(1, -1.25),
          );
        } else if (
          (C.level === "field" && f.level === "galaxy") ||
          (C.level === "galaxy" && f.level === "field")
        ) {
          const S = f.level === "galaxy";
          const w = S ? f : C,
            G = S ? C : f;
          const R = S ? v : 1 - v;
          const F = re((R - 0.72) / 0.28, 0, 1);
          it(G, 1, w.region.galaxy, R);
          pe.style.opacity = String(F);
          if (F > 0) {
            e.globalAlpha = F;
            e.drawImage(i, -24 + T, -24 + E, n + 48, t + 48);
            e.globalAlpha = 1;
            wt(w, F);
          }
        } else {
          const S = te.out;
          const w = S ? f : C,
            G = S ? C : f;
          const R = S ? 1 - v : v;
          const F = te.from.x - n / 2,
            Y = te.from.y - t / 2;
          const J = 1 + 8 * R * R;
          e.save();
          e.translate(n / 2 - F * R * J, t / 2 - Y * R * J);
          e.scale(J, J);
          e.translate(-n / 2, -t / 2);
          if (1 - R * R > 1 / 255) st(w);
          e.restore();
          e.globalAlpha = R * R;
          e.drawImage(i, -24 + T, -24 + E, n + 48, t + 48);
          e.globalAlpha = 1;
          if (w.level === "galaxy") pe.style.opacity = String(1 - R);
          if (R > 0) {
            const x = 0.018 + 0.982 * R * R;
            e.save();
            e.translate(n / 2 + F * (1 - R), t / 2 + Y * (1 - R));
            e.scale(x, x);
            e.translate(-n / 2, -t / 2);
            st(G);
            e.restore();
            if (G.level === "galaxy") pe.style.opacity = String(R);
          }
        }
      }
      if (te && g === 1) {
        const C = te.focus;
        te = undefined;
        Ce.removeAttribute("inert");
        if (C !== undefined && f.level !== "field")
          (fe[C] ?? (f.level === "opening" ? _e : je)).focus();
      }
    }
    function Ae(o, d, f = false, g) {
      if (!se && !ot.matches) {
        te = Rt(y, o, d, f, g, te, performance.now());
        Ce.setAttribute("inert", "");
      }
      y = o;
      le = 0;
      A?.clear();
      delete ie.dataset.planet;
      ie.removeAttribute("data-refining");
      if (y.level === "galaxy" && y.region.galaxy.design !== L?.design) vt();
      ee = 0;
      rn();
      oe();
    }
    function Me(o, d = 0, f = d, g, v = Ke[f] ?? { x: n / 2, y: t / 2 }) {
      if (y.level === "work" && o === "work") {
        kt(d);
        return;
      }
      ve.push({ scene: y, target: f, point: v });
      Ae(
        {
          ...Re,
          level: o,
          region: o === "work" ? jt(d) : g ? We(g, 0) : y.region,
          system: o === "system" ? d : o === "world" ? y.system : 0,
          index: d,
          ...(y.level === "opening" && o === "field"
            ? {
                turn: y.turn,
                time: se ? 0 : y.time,
                tilt: y.tilt,
              }
            : {}),
        },
        v,
      );
    }
    function Fe() {
      const o = ve.pop();
      if (!o) return;
      if (o.scene.level === "field" && y.level === "galaxy")
        Ge = y.region.galaxy.address;
      else Ge = undefined;
      Ae(o.scene, o.point, true, o.target);
      if (!te && y.level !== "field")
        (fe[o.target] ?? (y.level === "opening" ? _e : je)).focus();
    }
    function Qe(o, d, f, g = false) {
      const v = document.createElement("button"),
        T = document.createElement("span");
      v.className = "target";
      v.dataset.destination = d;
      T.textContent = o;
      v.append(T);
      if (g) v.dataset.work = String(f);
      const E = fe.length;
      v.onclick = () => Me(d, f, E);
      Ce.append(v);
      fe.push(v);
      return v;
    }
    function rn() {
      const o = y,
        d = o.level === "opening";
      if (d) delete Ie.dataset.scale;
      else Ie.dataset.scale = o.level;
      _e.hidden = !d;
      je.hidden = document.querySelector("#zoom").hidden = d;
      const f = o.level === "galaxy";
      ne("depth").hidden = !f && o.level !== "work";
      ne("depth").textContent = f ? "Deep field" : "Locate";
      ne("previous").hidden = ne("next").hidden = d;
      document.querySelector("#atlas").hidden = d;
      const g = f ? "region" : o.level === "field" ? "sector" : "destination";
      ne("previous").disabled = f && o.region.number === 0;
      ne("next").disabled = f && o.region.number === 1;
      if (
        (o.level === "phenomenon" && o.region.sights.length === 1) ||
        (o.level === "system" && o.region.systems.length === 1) ||
        (o.level === "world" &&
          o.region.systems[o.system].worlds.length === 1) ||
        (o.level === "work" && he.length === 1)
      )
        ne("previous").hidden = ne("next").hidden = true;
      for (const S of ["previous", "next"]) {
        const w = (S === "previous" ? "Previous " : "Next ") + g;
        ne(S).title = w;
        ne(S).setAttribute("aria-label", w);
      }
      document.querySelector("#detail").hidden = o.level !== "work";
      fe = [];
      Ke = [];
      Ce.replaceChildren();
      qe.clear();
      const { galaxy: v, systems: T, sights: E, number: P } = o.region;
      const C = lt;
      C.textContent = "";
      switch (o.level) {
        case "opening":
          Le.textContent = "The Universe";
          break;
        case "field":
          Le.textContent = "Deep field";
          break;
        case "galaxy":
          Le.textContent = v.name;
          C.textContent = `${v.shape} · ${P + 1}`;
          T.forEach((S, w) => Qe(yt(o, w), "system", w));
          E.forEach((S, w) => Qe(S, "phenomenon", w));
          Yt(o).forEach((S) => {
            const w = S[0];
            const G = S.length > 1;
            const R = Qe(
              G ? `${S.length} published works` : he[w].link.textContent,
              "work",
              w,
              true,
            );
            if (G) {
              R.dataset.cluster = String(S.length);
              R.onclick = () => ft(S);
            }
          });
          break;
        case "system":
          C.textContent = T[o.system].binary
            ? "Binary system"
            : T[o.system].type;
          Le.textContent = yt(o, o.system);
          T[o.system].worlds.forEach((S, w) => Qe(Xt(o, w), "world", w));
          break;
        case "world":
          C.textContent = T[o.system].worlds[o.index].type;
          Le.textContent = Xt(o, o.index);
          break;
        case "phenomenon":
          C.textContent = v.name;
          Le.textContent = E[o.index];
          break;
        case "work": {
          const S = he[o.index];
          Le.textContent = `V–${S.seed.toString(36).toUpperCase()}`;
          C.textContent = `${S.type} · ${v.name}`;
          const w = document.querySelector("#poem");
          w.href = S.link.dataset.path;
          w.textContent = S.link.textContent + " ↗";
        }
      }
      if (!d && !document.activeElement?.closest("#atlas button:not([hidden])"))
        je.focus({ preventScroll: true });
    }
    function kt(o) {
      Ae(
        {
          ...Re,
          level: "work",
          index: o,
          region: jt(o),
        },
        { x: n / 2, y: t / 2 },
      );
    }
    function St(o) {
      const { region: d, level: f } = y;
      if (f === "field") {
        Ae({ ...y, turn: y.turn + o }, { x: n / 2, y: t / 2 });
        return;
      }
      if (f === "galaxy") {
        const T = d.number + o;
        if (T < 0 || T > 1) return;
        Ae(
          { ...Re, level: f, region: We(d.galaxy, T) },
          { x: n * (0.5 + 0.22 * o), y: t * 0.5 },
        );
        return;
      }
      const g =
        f === "work"
          ? he.length
          : f === "system"
            ? d.systems.length
            : f === "phenomenon"
              ? d.sights.length
              : d.systems[y.system].worlds.length;
      const v = (y.index + o + g) % g;
      if (f === "work") {
        kt(v);
        return;
      }
      Ae(
        {
          ...y,
          index: v,
          system: y.level === "system" ? v : y.system,
          turn: 0,
          time: 0,
        },
        { x: n * 0.5 + o * n * 0.3, y: t * 0.5 },
      );
    }
    function ct(o) {
      se = o;
      ee = 0;
      if (o) {
        te = undefined;
        Ce.removeAttribute("inert");
      }
      Ve.title = se ? "Resume motion" : "Pause motion";
      Ve.setAttribute("aria-label", Ve.title);
      Ve.querySelector("path").setAttribute(
        "d",
        se ? "M7 5l11 7-11 7z" : "M9 5v14M15 5v14",
      );
      oe();
    }
    function xt() {
      y.turn = y.time = y.tilt = ee = 0;
      y.zoom = 1;
      oe();
    }
    function He(o, d = n / 2, f = t / 2) {
      be = performance.now() + 150;
      if (y.level === "opening") {
        Me("field");
        return;
      }
      if (y.level === "galaxy" && o < 1 && y.zoom < 0.69 && !te) {
        Fe();
        return;
      }
      const g = y.zoom;
      y.zoom = re(
        y.zoom * o,
        0.6,
        y.level === "field" ? 8 : y.level === "world" ? 4 : 2.45,
      );
      if (y.level === "field") {
        const v = 1 / g - 1 / y.zoom;
        y.turn += (d / n - 0.5) * v;
        y.tilt += (f / t - 0.5) * v;
      }
      oe();
    }
    function Ue(o, d) {
      be = performance.now() + 150;
      if (y.level === "opening") Me("field");
      if (y.level === "field") {
        y.turn -= o / n / y.zoom;
        y.tilt -= d / t / y.zoom;
        oe();
        return;
      }
      y.turn += o * 0.006;
      y.tilt = re(y.tilt + d * 0.004, -1.25, 1.25);
      oe();
    }
    Ct(
      Ie,
      (o, d) => {
        Ue(o, d);
        ee = y.level === "field" ? 0 : re(o * 0.00022, -0.003, 0.003);
      },
      He,
      () => {
        if (y.level === "opening") Me("field");
        else if (y.level === "work") Fe();
      },
      "#space,.target",
    );
    _e.onclick = () => Me("field");
    je.onclick = Fe;
    ne("depth").onclick = () => {
      if (y.level !== "work") {
        Fe();
        return;
      }
      const { region: o, index: d } = y;
      const { x: f, y: g } = o.galaxy;
      ve.length = 0;
      ve.push(
        { scene: { ...Re }, target: -1, point: { x: n / 2, y: t / 2 } },
        {
          scene: { ...Re, level: "field", turn: f, tilt: g },
          target: -1,
          point: { x: n / 2, y: t / 2 },
        },
      );
      Ae(
        { ...Re, level: "galaxy", region: o, located: d },
        { x: n / 2, y: t / 2 },
        true,
        o.systems.length + o.sights.length,
      );
      if (!te) Ce.querySelector(`[data-work="${d}"]`)?.focus();
    };
    ne("previous").onclick = () => St(-1);
    ne("next").onclick = () => St(1);
    ne("help").onclick = () => Ye.showModal();
    Ye.onclose = oe;
    let ft;
    if (ye) {
      let C = function () {
          const w = E.slice(P, P + 40).map((G) => he[G].link);
          o.append(...w);
          P += w.length;
          f.hidden = P === E.length;
          g.textContent = d.hidden ? "" : `${P} of ${E.length} shown`;
          return w[0];
        },
        S = function () {
          const w = d.value.trim().toLowerCase();
          E = w
            ? T.filter((G) => he[G].link.textContent.toLowerCase().includes(w))
            : T;
          o.replaceChildren();
          P = 0;
          C();
          o.scrollTop = 0;
        };
      ne("random-work").onclick = () => {
        ye.close();
        const w =
          y.level === "work" && T.length > 1
            ? T.filter((G) => G !== y.index)
            : T;
        Me("work", w[Math.floor(Math.random() * w.length)], -1);
      };
      const o = ye.querySelector(".catalog");
      const d = document.createElement("input");
      d.type = "search";
      d.placeholder = "Filter by title";
      d.setAttribute("aria-label", d.placeholder);
      const f = document.createElement("button");
      f.type = "button";
      f.textContent = "Show more";
      const g = document.createElement("span");
      g.setAttribute("role", "status");
      o.before(d, g);
      o.after(f);
      const v = he.map((w, G) => G);
      let T = v,
        E = v,
        P = 0;
      d.oninput = S;
      f.onclick = () => C()?.focus();
      ft = (w = v) => {
        T = w;
        d.value = "";
        d.hidden = T.length <= 40;
        ye.querySelector("h2").textContent =
          w === v ? "Published works" : `Cluster · ${w.length} works`;
        S();
        ye.showModal();
      };
      if (v.length > 40) S();
      ne("works").onclick = () => ft();
      ye.onclose = oe;
      o.onclick = (w) => {
        const G = w.target.closest("button[data-index]");
        if (!G) return;
        ye.close();
        Me("work", Number(G.dataset.index), -1);
      };
    }
    const ut = document.querySelectorAll("#zoom button");
    ut[0].onclick = () => He(0.83);
    ut[1].onclick = xt;
    ut[2].onclick = () => He(1.2);
    Ve.onclick = () => ct(!se);
    ot.onchange = () => ct(ot.matches);
    document.onkeydown = (o) => {
      if (Ye.open || ye?.open || o.metaKey || o.altKey || o.ctrlKey) return;
      switch (o.key) {
        case "Escape":
          Fe();
          break;
        case "ArrowLeft":
          Ue(-30, 0);
          break;
        case "ArrowRight":
          Ue(30, 0);
          break;
        case "ArrowUp":
          Ue(0, -35);
          break;
        case "ArrowDown":
          Ue(0, 35);
          break;
        case "+":
        case "=":
          He(1.2);
          break;
        case "-":
          He(0.83);
          break;
        case "0":
          xt();
          break;
        case "f":
          _t.click();
          break;
        case "Enter":
          if (y.level === "opening" && o.target === document.body) Me("field");
          else return;
          break;
        default:
          return;
      }
      o.preventDefault();
    };
    document.onvisibilitychange = () => {
      if (document.hidden) {
        cancelAnimationFrame(U);
        U = 0;
        ee = 0;
      } else {
        ae = 0;
        oe();
      }
    };
    let ze = 0;
    window.onresize = () => {
      if (!ze)
        ze = requestAnimationFrame(() => {
          ze = 0;
          $e();
        });
    };
    pe.addEventListener("webglcontextlost", (o) => {
      o.preventDefault();
      B = undefined;
      pe.hidden = true;
      Ie.dataset.graphics = "canvas";
      oe();
    });
    pe.addEventListener("webglcontextrestored", vt);
    ie.addEventListener("contextrestored", $e);
    window.onpagehide = (o) => {
      cancelAnimationFrame(ze);
      ze = 0;
      cancelAnimationFrame(U);
      U = 0;
      if (!o.persisted) {
        O = true;
        A?.dispose();
        B?.dispose();
        Qt();
      }
    };
    window.onpageshow = $e;
    document.querySelector(".tools").hidden = _e.hidden = false;
    $e();
    pe.hidden = true;
    Ie.dataset.graphics = "canvas";
    ct(se);
    l = await mt(512);
    oe();
    c = await pt(n < 700 ? 768 : 1152);
    oe();
  }
  var Kt = ie.getContext("2d", { alpha: false });
  if (Kt) yn(Kt);
  else document.querySelector("#level").textContent = "Canvas unavailable";
})();
