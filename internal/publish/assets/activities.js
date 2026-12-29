// web/ts/activity_tools.ts
var k = (n) => document.getElementById(n);
var S = (n) => k(n);
var O = (n) => k(n);

// web/ts/status.ts
var K = () => document.getElementById("activity-status");
function X(n) {
  const y = K();
  return y?.dataset.owner === n ? y : null;
}
function q(n, y) {
  const b = X(n);
  if (b) b.textContent = y;
}

// web/ts/discovery.ts
function _(n, y, { saveButton: b, readIDs: v }) {
  let a = y();
  const i = document.getElementById("discovery");
  const r = "verse.reader.feature";
  const s = Math.ceil(n.length / 4);
  const l = {
    any: n,
    new: n.slice(0, s),
    old: n.slice(-s),
    short: [...n].sort((t, c) => t.length - c.length).slice(0, s),
  };
  let g = n[a % n.length];
  try {
    const t = sessionStorage.getItem(r);
    g = n.find((c) => `${a}:${c.id}` === t) ?? g;
  } catch {}
  const f = b(S("keep"), () => g.id);
  const p = [];
  let e = [];
  let o = "any";
  function w(t) {
    g = t;
    f();
    q("wander", "");
    i.hidden = false;
    i.querySelector("h2").textContent = t.title;
    i.querySelector(".passage").textContent = t.excerpt;
    const c = i.querySelector("time");
    c.dateTime = t.published;
    c.textContent = new Date(t.published).toLocaleDateString("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    });
    document.getElementById("read-selection").href = t.path;
    S("previous").disabled = !p.length;
    try {
      sessionStorage.setItem(r, `${a}:${t.id}`);
    } catch {}
  }
  function C() {
    const t = o === "unread" ? v() : null;
    if (t) e = e.filter((A) => !t.has(A.id));
    if (!e.length) {
      const A = t ? n.filter((I) => !t.has(I.id)) : l[o];
      e = A.filter((I) => I !== g);
      if (!e.length) {
        q("wander", A.length ? "Only this work matches." : "No unread works.");
        return;
      }
    }
    p.push(g);
    if (p.length > 30) p.shift();
    const c = Math.floor(Math.random() * e.length);
    const x = e[c];
    e[c] = e[e.length - 1];
    e.pop();
    w(x);
  }
  S("next").onclick = C;
  S("previous").onclick = () => {
    const t = p.pop();
    if (t) {
      e = e.filter((c) => c !== t);
      w(t);
    }
  };
  k("directions").onchange = (t) => {
    o = t.target.value;
    e = [];
    C();
  };
  const M = () => {
    if (o === "unread") e = [];
  };
  window.addEventListener("historycleared", M);
  window.addEventListener("storage", (t) => {
    if (!t.key || (t.key === "verse.reader.read" && !t.newValue)) M();
  });
  document.getElementById("wander-tools").hidden = false;
  if (n.length === 1) {
    S("previous").hidden = S("next").hidden = true;
    document.querySelector("[popovertarget=directions]").hidden = true;
  }
  w(g);
  return () => {
    if (a === y()) return;
    a = y();
    p.length = 0;
    e = [];
    o = "any";
    k("directions").querySelector('[value="any"]').checked = true;
    w(n[a % n.length]);
  };
}

// web/ts/games.ts
function F(n, y) {
  let b = y();
  const v = k("challenge"),
    a = k("puzzle"),
    i = k("answer"),
    r = k("original");
  const s = S("check"),
    l = S("hint"),
    g = S("daily"),
    f = S("new-game");
  let p = false,
    e = 0;
  const o = (c) => [...c.matchAll(/\p{L}[\p{L}\p{M}’'-]*/gu)];
  const w = n.map((c) => ({
    entry: c,
    lines: c.excerpt
      .replace(/(?:\.\.\.|…)$/u, "…")
      .split(
        `
`,
      )
      .map((x) => x.trim())
      .filter((x) => x && !x.endsWith("…")),
  }));
  const C = w.filter((c) => new Set(c.lines.slice(0, 6)).size >= 3);
  const M = w.filter((c) => c.lines.some((x) => o(x).length >= 3));
  function t(c) {
    b = y();
    const x = p ? M : C;
    a.replaceChildren();
    i.textContent = "";
    r.hidden = true;
    s.hidden = p || !x.length;
    l.hidden = f.hidden = g.hidden = !x.length;
    if (!x.length) {
      v.textContent = "No suitable excerpts yet.";
      return;
    }
    e = c
      ? b % x.length
      : (e + 1 + Math.floor(Math.random() * (x.length - 1))) % x.length;
    f.hidden = x.length === 1;
    const { entry: A, lines: I } = x[e];
    r.href = A.path;
    const z = (h) => {
      i.textContent = h;
      r.hidden = false;
      l.hidden = s.hidden = true;
      for (const u of a.querySelectorAll("button")) u.disabled = true;
      r.focus();
    };
    if (p) {
      const h = I.find((j) => o(j).length >= 3);
      const u = o(h).slice(1);
      const L = u.sort((j, D) => D[0].length - j[0].length)[0];
      const H = L[0];
      v.textContent =
        h.slice(0, L.index) + "____" + h.slice(L.index + H.length);
      const W = [
        "silence",
        "garden",
        "morning",
        "shadow",
        "window",
        "river",
        "light",
      ].filter((j) => j !== H.toLowerCase());
      const R = e % W.length;
      const U = [W[R], W[(R + 2) % W.length]];
      U.splice((e + b) % 3, 0, H);
      for (const j of U) {
        const D = document.createElement("button");
        D.textContent = j;
        D.onclick = () => {
          v.textContent = h;
          z(j === H ? "Exactly." : `The original word was “${H}”.`);
        };
        a.append(D);
      }
      l.onclick = () => {
        i.textContent = `Starts with ${H.match(/^\P{M}\p{M}*/u)?.[0]}.`;
      };
      return;
    }
    const m = I.slice(0, 6);
    const d = [...m];
    let T = b + e;
    for (let h = d.length - 1; h > 0; h--) {
      T = (Math.imul(T, 1664525) + 1013904223) >>> 0;
      const u = Math.floor((c ? T / 2 ** 32 : Math.random()) * (h + 1));
      [d[h], d[u]] = [d[u], d[h]];
    }
    if (d.every((h, u) => h === m[u])) d.push(d.shift());
    v.textContent = "Select two lines to swap them into the original order.";
    let E = -1;
    for (let h = 0; h < d.length; h++) {
      const u = document.createElement("button");
      u.textContent = d[h];
      u.setAttribute("aria-pressed", "false");
      u.draggable = true;
      u.ondragstart = (L) => {
        L.dataTransfer?.setData("text/plain", u.textContent);
        if (E !== -1 && E !== h) a.children[E].click();
        if (E !== h) u.click();
      };
      u.ondragover = (L) => L.preventDefault();
      u.ondragend = () => {
        if (E === h) u.click();
      };
      u.ondrop = (L) => {
        L.preventDefault();
        if (E !== -1) u.click();
      };
      u.onclick = () => {
        if (E < 0) {
          E = h;
          u.setAttribute("aria-pressed", "true");
          return;
        }
        const L = a.children[E];
        L.setAttribute("aria-pressed", "false");
        [d[E], d[h]] = [d[h], d[E]];
        L.textContent = d[E];
        u.textContent = d[h];
        E = -1;
        i.textContent = "";
      };
      a.append(u);
    }
    l.onclick = () => {
      const h = d.findIndex((u, L) => u !== m[L]);
      i.textContent =
        h < 0 ? "All lines are in place." : `Line ${h + 1}: ${m[h]}`;
    };
    s.onclick = () => {
      if (d.every((h, u) => h === m[u]))
        z(`In the original order · ${A.title}`);
      else i.textContent = "A different arrangement. Try again or take a hint.";
    };
  }
  for (const c of document.querySelectorAll("[name=game]"))
    c.onchange = () => {
      p = c.value === "missing";
      t(true);
    };
  g.onclick = () => t(true);
  f.onclick = () => t(false);
  t(true);
  return () => {
    if (b !== y()) t(true);
  };
}

// web/ts/draft.ts
function N({ cardStudio: n, fullText: y, copyText: b }) {
  const v = O("draft-title"),
    a = k("draft-body"),
    i = O("byline"),
    r = O("persist");
  const s = "verse.reader.draft";
  const l = k("storage-note");
  const g = () => ({
    personal: true,
    title: v.value,
    body: a.value,
    byline: i.value,
    address: "",
    published: "",
  });
  const f = () => !!(a.value || v.value || i.value);
  const p = k("draft-card");
  const e = n(p);
  let o = false;
  let w = null;
  function C(m) {
    o = true;
    l.textContent = m;
    q("write", m);
  }
  function M() {
    l.textContent = r.checked
      ? "Saved in this browser."
      : "Kept in this tab until closed.";
    if (o) q("write", "");
    o = false;
  }
  function t(m) {
    const d = f()
      ? JSON.stringify({
          title: v.value,
          body: a.value,
          byline: i.value,
        })
      : null;
    if (d === null) m.removeItem(s);
    else m.setItem(s, d);
    return d;
  }
  function c() {
    k("word-count").textContent =
      `${a.value.match(/\S+/gu)?.length ?? 0} words`;
  }
  function x() {
    c();
    const m = r.checked ? "localStorage" : "sessionStorage";
    try {
      const d = window[m];
      if (r.checked && d.getItem(s) !== w) {
        r.checked = false;
        x();
        if (!o) {
          l.textContent =
            "The saved draft changed in another tab. This copy stays in this tab.";
          q("write", l.textContent);
        }
        return;
      }
      const T = t(d);
      if (r.checked) w = T;
      M();
    } catch {
      C("Cannot save changes. Export before leaving.");
    }
  }
  r.checked = false;
  for (const m of ["sessionStorage", "localStorage"]) {
    try {
      const d = window[m].getItem(s);
      if (d === null) continue;
      const T = JSON.parse(d);
      if (
        typeof T.body !== "string" ||
        typeof T.title !== "string" ||
        typeof T.byline !== "string"
      )
        throw Error();
      v.value = T.title;
      a.value = T.body;
      i.value = T.byline;
      r.checked = m === "localStorage";
      if (r.checked) w = d;
      o = false;
      q("write", "");
      break;
    } catch {
      C("Could not recover a draft. Export before leaving.");
    }
  }
  if (!o) M();
  c();
  a.onfocus = () => a.scrollIntoView({ block: "nearest" });
  for (const m of [v, a, i]) m.oninput = x;
  r.onchange = () => {
    const m = r.checked;
    try {
      const d = m ? localStorage : sessionStorage;
      const T = d.getItem(s);
      if (m && T && !confirm("Replace the draft saved on this device?")) {
        r.checked = false;
        return;
      }
      const E = t(d);
      try {
        if (d.getItem(s) !== E) throw Error();
        if (m) sessionStorage.removeItem(s);
        else if (localStorage.getItem(s) === w) localStorage.removeItem(s);
      } catch (h) {
        if (d.getItem(s) === E) {
          if (T === null) d.removeItem(s);
          else d.setItem(s, T);
        }
        throw h;
      }
      w = m ? E : null;
      M();
    } catch {
      r.checked = !m;
      C("Unable to change storage. Check browser settings.");
    }
  };
  S("clear-draft").onclick = () => {
    if (f() && !confirm("Permanently clear your draft?")) return;
    try {
      sessionStorage.removeItem(s);
      if (r.checked && localStorage.getItem(s) === w) {
        localStorage.removeItem(s);
        w = null;
      }
      v.value = a.value = i.value = "";
      e(null);
      c();
      q("write", "");
      o = false;
      r.checked = false;
      l.textContent = "Draft cleared.";
    } catch {
      C("Could not clear browser storage.");
    }
  };
  const A = S("writing-focus");
  A.onclick = () => {
    const m = k("write").toggleAttribute("data-expanded");
    A.textContent = m ? "Done" : "Focus";
    A.setAttribute("aria-pressed", String(m));
    a.focus();
  };
  document.addEventListener("keydown", (m) => {
    if (
      m.key === "Escape" &&
      k("write").hasAttribute("data-expanded") &&
      !document.querySelector(":popover-open") &&
      p.hidden
    )
      A.click();
  });
  const I = S("back-to-draft");
  I.onclick = () => {
    e(null);
    p.hidden = true;
    k("draft").hidden = false;
    a.focus();
  };
  const z = S("share-draft");
  z.hidden = typeof navigator.share !== "function";
  k("draft-export").onclick = async (m) => {
    const d = m.target;
    if (!(d instanceof HTMLButtonElement)) return;
    k("draft-export").hidePopover();
    const T = g();
    const E = y(T);
    if (!T.body.trim() && !T.title.trim()) {
      q("write", "Write something first.");
      a.focus();
      return;
    }
    const h = (u) => {
      if (!k("write").hidden && p.hidden && !o) q("write", u);
    };
    h("");
    switch (d.id) {
      case "copy-draft":
        h(
          (await b(E))
            ? "Copied."
            : "Could not copy. Select the text to copy it.",
        );
        break;
      case "download-draft": {
        const u = document.createElement("a");
        u.href = URL.createObjectURL(
          new Blob([E], { type: "text/plain;charset=utf-8" }),
        );
        u.download = "verse.txt";
        u.click();
        setTimeout(() => URL.revokeObjectURL(u.href), 1000);
        break;
      }
      case "share-draft":
        try {
          await navigator.share({ text: E });
        } catch (u) {
          if (!(u instanceof DOMException && u.name === "AbortError"))
            h("Sharing unavailable.");
        }
        break;
      case "make-card":
        k("draft").hidden = true;
        p.hidden = false;
        e(T);
        I.focus();
        break;
    }
  };
  return (m) => {
    if (m) {
      if (!p.hidden) I.click();
      if (a.value && !confirm("Append these lines to your draft?")) return;
      a.value +=
        (a.value
          ? `

`
          : "") + m;
      x();
      a.focus();
    }
    if (o) q("write", l.textContent);
  };
}
// internal/prompts/words.json
var V = {
  Quiet: {
    object: [
      "garden",
      "orchard",
      "porcelain",
      "thimble",
      "linen",
      "moth",
      "kettle",
      "moss",
      "pencil",
      "library",
      "bench",
      "pebble",
      "fern",
      "bowl",
      "needle",
      "mirror",
      "reed",
      "spoon",
      "dust",
      "attic",
      "envelope",
      "cove",
      "curtain",
      "tea",
      "clock",
      "hinge",
      "candle",
      "well",
      "saucer",
      "bay",
      "clay",
      "brook",
      "book",
      "willow",
    ],
    action: [
      "fold",
      "listen",
      "measure",
      "wait",
      "sift",
      "gather",
      "settle",
      "drift",
      "kneel",
      "smooth",
      "trace",
      "balance",
      "skim",
      "pause",
      "rinse",
      "count",
      "mend",
      "breathe",
      "observe",
    ],
    quality: [
      "distant",
      "still",
      "shallow",
      "ordinary",
      "narrow",
      "pale",
      "patient",
      "hollow",
      "even",
      "silver",
      "soft",
      "gradual",
      "bare",
      "damp",
      "cool",
      "minute",
      "muted",
    ],
    idea: [
      "rest",
      "distance",
      "patience",
      "permission",
      "habit",
      "solitude",
      "attention",
      "privacy",
      "relief",
      "order",
      "absence",
      "pace",
    ],
    "time/place": [
      "noon",
      "indoors",
      "Sunday",
      "beneath",
      "slowly",
      "autumn",
      "dusk",
      "nearby",
      "later",
      "between",
    ],
  },
  Tender: {
    object: [
      "wrist",
      "peach",
      "mitten",
      "cradle",
      "shoulder",
      "blanket",
      "loaf",
      "pillow",
      "pocket",
      "braid",
      "nest",
      "honey",
      "bicycle",
      "scarf",
      "button",
      "thermos",
      "soup",
      "palm",
      "cheek",
      "apron",
      "comb",
      "mango",
      "quilt",
      "milk",
      "thumb",
      "ribbon",
      "photograph",
      "ring",
      "toast",
      "shawl",
      "kitten",
      "sandal",
    ],
    action: [
      "remember",
      "shelter",
      "forgive",
      "hold",
      "tuck",
      "carry",
      "return",
      "feed",
      "warm",
      "wash",
      "share",
      "teach",
      "reach",
      "lean",
      "trust",
      "embrace",
    ],
    quality: [
      "borrowed",
      "familiar",
      "worn",
      "sleepy",
      "ripe",
      "gentle",
      "open",
      "tiny",
      "delicate",
      "willing",
      "close",
      "sweet",
      "clumsy",
      "generous",
      "kind",
    ],
    idea: [
      "care",
      "mercy",
      "home",
      "promise",
      "company",
      "affection",
      "longing",
      "generosity",
      "welcome",
      "kinship",
      "devotion",
      "gratitude",
    ],
    "time/place": [
      "Saturday",
      "beside",
      "together",
      "early",
      "again",
      "across",
      "spring",
      "here",
      "before",
      "once",
    ],
  },
  Bright: {
    object: [
      "copper",
      "kite",
      "bell",
      "trumpet",
      "sunflower",
      "pool",
      "lemon",
      "ladder",
      "fountain",
      "balcony",
      "orange",
      "wave",
      "sail",
      "scooter",
      "confetti",
      "plum",
      "parrot",
      "waterfall",
      "ferry",
      "butter",
      "horizon",
      "marigold",
      "window",
      "sunlight",
      "prism",
      "pepper",
      "torch",
      "tiger",
      "canary",
      "medal",
    ],
    action: [
      "dance",
      "tumble",
      "bloom",
      "burst",
      "lift",
      "race",
      "sparkle",
      "climb",
      "leap",
      "invent",
      "stretch",
      "swim",
      "scatter",
      "pour",
      "rise",
      "hurry",
      "celebrate",
      "glow",
    ],
    quality: [
      "bright",
      "yellow",
      "crisp",
      "wild",
      "golden",
      "awake",
      "clear",
      "electric",
      "fresh",
      "curious",
      "brilliant",
      "vivid",
      "bold",
      "green",
      "endless",
      "sunlit",
    ],
    idea: [
      "courage",
      "luck",
      "joy",
      "discovery",
      "freedom",
      "chance",
      "pride",
      "surprise",
      "wonder",
      "momentum",
      "delight",
      "beginnings",
      "hope",
    ],
    "time/place": [
      "morning",
      "today",
      "overhead",
      "June",
      "eastward",
      "tomorrow",
      "outside",
      "beyond",
      "already",
      "summer",
    ],
  },
  Playful: {
    object: [
      "pigeon",
      "umbrella",
      "sock",
      "banana",
      "crown",
      "mustard",
      "pickle",
      "bathtub",
      "balloon",
      "moustache",
      "biscuit",
      "boot",
      "watermelon",
      "dinosaur",
      "wig",
      "clown",
      "marble",
      "penguin",
      "noodle",
      "circus",
      "teapot",
      "chalk",
      "goose",
      "sauerkraut",
      "badge",
      "sockpuppet",
      "jellybean",
      "trampoline",
    ],
    action: [
      "juggle",
      "giggle",
      "swap",
      "wobble",
      "misplace",
      "bounce",
      "hiccup",
      "whistle",
      "wink",
      "tickle",
      "smuggle",
      "twirl",
      "sneeze",
      "chase",
      "bargain",
      "pretend",
      "prank",
      "skip",
    ],
    quality: [
      "reckless",
      "upside-down",
      "ridiculous",
      "crooked",
      "impatient",
      "enormous",
      "purple",
      "polka-dotted",
      "accidental",
      "sticky",
      "fizzy",
      "silly",
      "stubborn",
      "merry",
      "lopsided",
      "cheerful",
    ],
    idea: [
      "mischief",
      "nonsense",
      "confusion",
      "gossip",
      "applause",
      "coincidence",
      "chaos",
      "vanity",
      "laughter",
      "trouble",
      "appetite",
      "curiosity",
    ],
    "time/place": [
      "Tuesday",
      "sideways",
      "twice",
      "suddenly",
      "everywhere",
      "lunchtime",
      "backwards",
      "midnight",
      "almost",
      "meanwhile",
    ],
  },
  Strange: {
    object: [
      "velvet",
      "cathedral",
      "compass",
      "antler",
      "staircase",
      "elevator",
      "planet",
      "feather",
      "tunnel",
      "ink",
      "mask",
      "jellyfish",
      "pendulum",
      "comet",
      "machine",
      "echo",
      "map",
      "radio",
      "glacier",
      "tooth",
      "doorway",
      "aquarium",
      "key",
      "magnet",
      "shadow",
      "asteroid",
      "labyrinth",
      "fossil",
      "telescope",
      "wax",
    ],
    action: [
      "unravel",
      "translate",
      "float",
      "multiply",
      "whisper",
      "vanish",
      "trade",
      "borrow",
      "orbit",
      "tilt",
      "divide",
      "sprout",
      "reverse",
      "haunt",
      "become",
      "hatch",
      "flicker",
      "bend",
    ],
    quality: [
      "impossible",
      "transparent",
      "invisible",
      "weightless",
      "blue",
      "underwater",
      "mechanical",
      "liquid",
      "nameless",
      "double",
      "infinite",
      "luminous",
      "silvered",
      "spectral",
    ],
    idea: [
      "identity",
      "eternity",
      "gravity",
      "invention",
      "prophecy",
      "language",
      "ritual",
      "transformation",
      "mystery",
      "paradox",
      "disbelief",
      "resemblance",
    ],
    "time/place": [
      "Thursday",
      "elsewhere",
      "underneath",
      "never",
      "halfway",
      "winter",
      "yesterday",
      "nowhere",
      "inside",
    ],
  },
  Uneasy: {
    object: [
      "thunder",
      "siren",
      "wire",
      "corridor",
      "splinter",
      "glass",
      "password",
      "nail",
      "hornet",
      "engine",
      "glove",
      "basement",
      "ticket",
      "fence",
      "camera",
      "lock",
      "match",
      "receipt",
      "border",
      "debt",
      "hallway",
      "hammer",
      "latch",
      "gravel",
      "socket",
      "alley",
      "shard",
      "scaffold",
      "helmet",
    ],
    action: [
      "hesitate",
      "tremble",
      "interrupt",
      "refuse",
      "hide",
      "tighten",
      "follow",
      "argue",
      "spill",
      "freeze",
      "erase",
      "flinch",
      "warn",
      "repeat",
      "watch",
      "demand",
      "suspect",
      "retreat",
    ],
    quality: [
      "unsteady",
      "sharp",
      "bitter",
      "uncertain",
      "restless",
      "silent",
      "sudden",
      "rough",
      "fragile",
      "late",
      "missing",
      "uneven",
      "tense",
      "nervous",
      "brittle",
    ],
    idea: [
      "suspicion",
      "doubt",
      "guilt",
      "pressure",
      "alarm",
      "interruption",
      "judgement",
      "secrecy",
      "risk",
      "danger",
      "obligation",
      "fear",
    ],
    "time/place": [
      "Wednesday",
      "shortly",
      "afterwards",
      "downstairs",
      "tonight",
      "immediately",
      "behind",
      "northward",
      "soon",
    ],
  },
  Melancholic: {
    object: [
      "rust",
      "salt",
      "cinema",
      "coat",
      "station",
      "pier",
      "postcard",
      "ash",
      "snow",
      "calendar",
      "rain",
      "piano",
      "gate",
      "harbour",
      "shell",
      "lighthouse",
      "wallet",
      "street",
      "soil",
      "chair",
      "uniform",
      "tin",
      "violin",
      "handkerchief",
      "suitcase",
      "monument",
      "ferryboat",
      "lamp",
      "pierrot",
      "barrel",
    ],
    action: [
      "inherit",
      "leave",
      "forget",
      "empty",
      "fade",
      "lose",
      "sink",
      "outgrow",
      "pack",
      "dissolve",
      "regret",
      "depart",
      "miss",
      "surrender",
      "weep",
      "mourn",
    ],
    quality: [
      "far",
      "last",
      "weathered",
      "grey",
      "old",
      "faded",
      "tired",
      "vacant",
      "unsent",
      "alone",
      "unfinished",
      "broken",
      "lonely",
    ],
    idea: [
      "memory",
      "homesickness",
      "farewell",
      "loss",
      "waiting",
      "nostalgia",
      "grief",
      "silence",
      "change",
      "sorrow",
      "tenderness",
    ],
    "time/place": [
      "Monday",
      "December",
      "then",
      "October",
      "away",
      "upstairs",
      "night",
    ],
  },
};
// internal/prompts/fragments.json
var G = {
  Quiet: {
    image: [
      "steam on a mirror",
      "a sleeper’s breathing",
      "the click of knitting needles",
      "the underside of a leaf",
      "a cup left to cool",
      "water settling in a glass",
      "an empty reading room",
      "the weight of a coin",
      "a folded map",
      "one light upstairs",
    ],
    setting: [
      "before the bakery opens",
      "a train between stations",
      "after the last customer",
      "the middle of a long walk",
      "a Sunday without plans",
      "a path through tall grass",
      "a lull in the traffic",
      "a window facing north",
      "the hour of watering plants",
      "low tide",
    ],
    situation: [
      "someone sharpening a pencil",
      "a deliberate pause",
      "two strangers reading",
      "the habit of listening",
      "a shared bench",
      "a nearly finished puzzle",
      "a small repair",
      "a question kept for later",
      "an unhurried decision",
      "the sound of pages turning",
    ],
    detail: [
      "a sparrow in the eaves",
      "a pebble underfoot",
      "a coat drying slowly",
      "a margin left wide",
      "the hum of a freezer",
    ],
  },
  Tender: {
    image: [
      "a cup with two handles",
      "a missing button",
      "familiar handwriting",
      "half a ripe pear",
      "a borrowed bicycle",
      "the softer side of a blanket",
      "a lunch wrapped in paper",
      "a warm patch on the bed",
      "the smell of cardamom",
      "a mitten on a string",
    ],
    setting: [
      "in the back of a taxi",
      "the night before school",
      "at the kitchen sink",
      "a crowded family table",
      "the first day back",
      "a walk home together",
      "a doorway in winter",
      "the end of a visit",
      "an extra place at dinner",
      "before the baby wakes",
    ],
    situation: [
      "an apology practised aloud",
      "a hand held out",
      "a name said correctly",
      "someone saving a seat",
      "the privilege of teasing",
      "an inherited gesture",
      "a child explaining rain",
      "learning a new alphabet",
      "a recipe passed by phone",
      "a small act of courage",
    ],
    detail: [
      "an old joke between friends",
      "a father learning to sew",
      "careful footsteps",
      "two spoons in one bowl",
      "a song without words",
    ],
  },
  Bright: {
    image: [
      "sun on a steel roof",
      "the smell of oranges",
      "a kite above the flats",
      "a wet dog shaking",
      "a clean white wall",
      "the sharp edge of a lime",
      "a bucket full of cherries",
      "a new pair of shoes",
      "a yellow front door",
      "a burst of brass",
    ],
    setting: [
      "an open-air swimming pool",
      "halfway up a hill",
      "the first warm evening",
      "a roof above the festival",
      "the day after exams",
      "the last mile downhill",
      "a street full of flags",
      "the hour the ferry arrives",
      "after a summer shower",
      "the first train out",
    ],
    situation: [
      "an unexpected invitation",
      "an answer shouted back",
      "good news travelling fast",
      "a sudden appetite",
      "a child on stilts",
      "a song everyone knows",
      "a stranger joining in",
      "permission to begin",
      "a band tuning up",
      "a race to the water",
    ],
    detail: [
      "a lucky guess",
      "a window flung open",
      "fresh paint on a boat",
      "a dance in a work uniform",
      "a key of your own",
    ],
  },
  Playful: {
    image: [
      "a pudding with a passport",
      "an enormous teaspoon",
      "two left boots",
      "a solemn duck",
      "a hat full of peas",
      "an ambitious houseplant",
      "a squeaky throne",
      "a handwritten trophy",
      "a suitcase of socks",
      "an edible compass",
    ],
    setting: [
      "five minutes before dinner",
      "a wedding on roller skates",
      "an underground picnic",
      "a parade of one",
      "the wrong birthday party",
      "a museum of bad ideas",
      "a race in slow motion",
      "an unscheduled holiday",
      "the queue for a miracle",
      "a very small revolution",
    ],
    situation: [
      "an argument about jam",
      "a bargain with a goat",
      "a promise made in jest",
      "a professional daydreamer",
      "a badly timed hiccup",
      "a conspiracy of aunts",
      "a reluctant magician",
      "a mayor in disguise",
      "a joke told backwards",
      "a lesson in whistling",
    ],
    detail: [
      "a wildly inaccurate portrait",
      "a ridiculous inheritance",
      "a competition for snails",
      "a villain on holiday",
      "a very polite ghost",
    ],
  },
  Strange: {
    image: [
      "a staircase made of salt",
      "a key that grows teeth",
      "a moth the size of a coat",
      "a glass orchard",
      "a borrowed shadow",
      "an inside-out glove",
      "a telephone full of sand",
      "a clock with roots",
      "the taste of blue",
      "a box of unfinished names",
    ],
    setting: [
      "an island under the stairs",
      "the thirteenth floor",
      "a town without corners",
      "a train travelling backwards",
      "the shore of a second sea",
      "a winter lasting one hour",
      "a sky below the pavement",
      "a room inside a word",
      "the far side of sleep",
      "a library beneath a lake",
    ],
    situation: [
      "a letter from next year",
      "a dream shared by strangers",
      "a voice without a mouth",
      "a conversation with gravity",
      "a visitor made of weather",
      "an echo arriving early",
      "a missing reflection",
      "a secret taught to birds",
      "a name changing shape",
      "a door remembering touch",
    ],
    detail: [
      "an extra season",
      "a map of a sound",
      "the smell of lightning",
      "a tide of feathers",
      "a shadow facing east",
    ],
  },
  Uneasy: {
    image: [
      "wet footprints",
      "a snapped thread",
      "a receipt for two",
      "a camera pointed inward",
      "a humming wire",
      "a stain that spreads",
      "a chair against a door",
      "a glove on the stairs",
      "an unmarked van",
      "a loose floorboard",
    ],
    setting: [
      "the last bus of the night",
      "an unfamiliar shortcut",
      "a corridor without windows",
      "a checkpoint at dawn",
      "an unplanned stop",
      "the edge of a quarry",
      "outside a locked office",
      "a minute before the verdict",
      "a basement during rain",
      "a lift between floors",
    ],
    situation: [
      "someone humming upstairs",
      "a name crossed out",
      "an unanswered knock",
      "an order given twice",
      "a stranger with a spare key",
      "a rehearsed explanation",
      "an accidental witness",
      "a question about loyalty",
      "a smile held too long",
      "an impatient silence",
    ],
    detail: [
      "a delayed warning",
      "the smell of hot metal",
      "a familiar wrong number",
      "a promise under pressure",
      "a sudden change of plans",
    ],
  },
  Melancholic: {
    image: [
      "an unopened invitation",
      "a rusted swing",
      "a suitcase still packed",
      "a coat with empty pockets",
      "a book with a dedication",
      "a ring of pale skin",
      "a washed-out photograph",
      "a ticket for yesterday",
      "the last of the tea",
      "a cracked violin case",
    ],
    setting: [
      "the last day of summer",
      "a station after departure",
      "a cinema closing down",
      "the empty side of a street",
      "the week after a move",
      "a garden gone to seed",
      "an old address",
      "a harbour in December",
      "after the guests have gone",
      "the final night shift",
    ],
    situation: [
      "an accent almost forgotten",
      "a tune missing its ending",
      "a farewell by mistake",
      "a birthday marked alone",
      "a debt of gratitude",
      "a friendship kept on paper",
      "a custom falling away",
      "a conversation cut short",
      "a promise outlived",
      "a word no longer used",
    ],
    detail: [
      "a slow leak",
      "a favourite shop boarded up",
      "a house stripped of paint",
      "a call made out of habit",
      "a faded line on the wall",
    ],
  },
};

// web/ts/prompts.ts
function ee() {
  const n = [];
  let y = -1;
  return {
    get current() {
      return n[y];
    },
    canMove(b) {
      return !!n[y + b];
    },
    move(b) {
      if (this.canMove(b)) y += b;
    },
    add(b) {
      n.splice(++y, n.length, b);
      if (n.length > 32) {
        n.shift();
        y--;
      }
    },
    clear() {
      n.length = 0;
      y = -1;
    },
  };
}
function te(n, y) {
  return n[Math.floor(y() * n.length)];
}
var B = (n) => n.normalize().toLowerCase();
function P(n, y = Math.random) {
  const b = n === "Words" ? V : G;
  const v = Object.entries(b).flatMap(([r, s]) =>
    Object.entries(s).flatMap(([l, g]) =>
      g.map((f) => ({ tone: r, kind: l, text: f })),
    ),
  );
  const a = ee();
  function i(r, s = a.current?.tone ?? "Any") {
    const l = a.current?.slots ?? [];
    const g = l.slice();
    const f = (o) => !l[o]?.locked && (r === undefined || o === r);
    if (![0, 1, 2].some(f)) return;
    const p = new Set(l.filter((o, w) => !f(w)).map((o) => o.kind));
    const e = new Set(l.map((o) => B(o.text)));
    for (let o = 0; o < 3; o++) {
      if (!f(o)) continue;
      const w = v.filter(
        (c) => (s === "Any" || s === c.tone) && !e.has(B(c.text)),
      );
      const C = w.filter((c) => !p.has(c.kind));
      const { text: M, kind: t } = te(C.length ? C : w, y);
      g[o] = { text: M, kind: t, locked: false };
      e.add(B(M));
      p.add(t);
    }
    a.add({ slots: g, tone: s });
  }
  i();
  return {
    history: a,
    redraw: i,
    get draw() {
      return a.current;
    },
    get text() {
      return this.draw.slots
        .map((r) => r.text)
        .join(
          n === "Words"
            ? " · "
            : `
`,
        );
    },
    lock(r, s) {
      const l = this.draw.slots;
      l[r] = { ...l[r], locked: s };
    },
    edit(r, s) {
      const l = s.trim();
      if (!l) return "Enter some text.";
      if (n === "Words" && /\s/u.test(l))
        return "Use Fragments for more than one word.";
      if (Array.from(l).length > (n === "Words" ? 32 : 80))
        return "Please shorten this entry.";
      if (this.draw.slots.some((f, p) => p !== r && B(f.text) === B(l)))
        return "Already in this set.";
      const g = this.draw.slots.slice();
      g[r] = { text: l, kind: "custom", locked: true };
      a.add({ ...this.draw, slots: g });
      return "";
    },
  };
}

// web/ts/inkling.ts
function J() {
  return {
    style: "Words",
    Words: P("Words"),
    Fragments: P("Fragments"),
  };
}
function ne(n, y, b) {
  const v = document.querySelector(".composition");
  const a = [...v.querySelectorAll("button")];
  const i = () => n[n.style];
  const r = [...k("locks").querySelectorAll(".word-row")].map((l, g) => {
    const f = l.querySelector("label");
    const p = f.querySelector("input");
    const e = l.querySelector("[type=text]");
    const [o, w, C] = l.querySelectorAll("button");
    function M(t) {
      f.hidden = o.hidden = t;
      e.hidden = w.hidden = C.hidden = !t;
      e.setCustomValidity("");
      e.value = t ? i().draw.slots[g].text : "";
      if (t) {
        e.focus();
        e.select();
      }
    }
    o.onclick = () => {
      s();
      M(true);
    };
    C.onclick = () => {
      M(false);
      o.focus();
    };
    w.onclick = () => {
      e.setCustomValidity(i().edit(g, e.value));
      if (!e.reportValidity()) return;
      s();
      o.focus();
    };
    e.oninput = () => e.setCustomValidity("");
    e.onkeydown = (t) => {
      if (t.isComposing) return;
      if (t.key === "Escape" || t.key === "Enter") {
        t.preventDefault();
        (t.key === "Escape" ? C : w).click();
      }
    };
    p.onchange = () => {
      i().lock(g, p.checked);
      s();
    };
    a[g].onclick = () => {
      i().redraw(g);
      s();
    };
    return () => {
      M(false);
      const { text: t, locked: c } = i().draw.slots[g];
      f.querySelector("span").textContent = f.querySelector("svg")
        ? t
        : `Lock ${t}`;
      p.setAttribute("aria-label", `Lock ${t}`);
      p.checked = c;
      e.setAttribute("aria-label", `Replacement for ${t}`);
      o.setAttribute("aria-label", `Edit ${t}`);
      const x = a[g];
      x.disabled = c;
      x.setAttribute("aria-label", c ? `${t}, locked` : `Change ${t}`);
      if (x.textContent !== t) x.textContent = t;
    };
  });
  function s() {
    const { history: l, draw: g } = i();
    const f = n.style === "Fragments";
    v.classList.toggle("fragments", f);
    const p = f
      ? `
`
      : " · ";
    for (const e of v.childNodes)
      if (e.nodeType === Node.TEXT_NODE && e.textContent !== p)
        e.textContent = p;
    k("inkling-hint").textContent = f
      ? "Three ideas to write from."
      : "Three words to write from.";
    r.forEach((e) => e());
    y.disabled = g.slots.every((e) => e.locked);
    S("prompt-back").disabled = !l.canMove(-1);
    S("prompt-forward").disabled = !l.canMove(1);
    b();
  }
  return {
    setStyle(l) {
      n.style = l;
      s();
    },
    render: s,
    get text() {
      return i().text;
    },
    next(l) {
      i().redraw(undefined, l);
      s();
    },
    move(l) {
      i().history.move(l);
      s();
    },
    reset() {
      Object.assign(n, J());
      s();
    },
  };
}
function Q(n, y, b) {
  let v = 0;
  const a = S("again");
  const i = J();
  const r = document.querySelector('[popovertarget="word-tone"]');
  const s = document.querySelector('[popovertarget="word-style"]');
  const l = document.querySelector('[popovertarget="word-locks"]');
  const g = document.querySelectorAll("#word-tools input[type=radio]");
  const f = ne(i, a, () => {
    const e = i[i.style].draw;
    for (const w of g)
      w.checked = w.value === (w.name === "tone" ? e.tone : i.style);
    r.disabled = a.disabled;
    r.classList.toggle("chosen", e.tone !== "Any");
    s.classList.toggle("chosen", i.style !== "Words");
    const o = e.slots.filter((w) => w.locked).length;
    l.textContent = o ? `Lock · ${o}` : "Lock";
    l.classList.toggle("chosen", o > 0);
    v++;
    b("");
  });
  a.onclick = () => f.next();
  for (const e of g) {
    e.onchange = () => {
      if (e.name === "tone") f.next(e.value);
      else f.setStyle(e.value);
    };
    e.onclick = (o) => {
      if (o.detail) e.closest("[popover]").hidePopover();
    };
    e.onkeydown = (o) => {
      if (o.key === "Enter" || o.key === " ") {
        o.preventDefault();
        e.click();
        e.closest("[popover]").hidePopover();
      }
    };
  }
  const p = () => k("word-options").hidePopover();
  S("prompt-back").onclick = () => {
    f.move(-1);
    p();
  };
  S("prompt-forward").onclick = () => {
    f.move(1);
    p();
  };
  S("prompt-reset").onclick = () => {
    f.reset();
    p();
  };
  S("copy-words").onclick = async () => {
    k("word-options").hidePopover();
    const e = ++v;
    const o = await n(f.text);
    if (v === e) b(o ? "Copied." : "Could not copy.");
  };
  S("send-words").onclick = () => {
    k("word-options").hidePopover();
    y(f.text);
  };
  f.render();
  k("word-tools").hidden = false;
}

// web/ts/activities.ts
function Ee(n) {
  let y = false;
  let b, v, a;
  return {
    words(i, r) {
      if (!y) Q(n.copyText, i, r);
      y = true;
    },
    write(i) {
      b ??= N(n);
      b(i);
    },
    wander(i, r) {
      a ??= _(i, r, n);
      a();
    },
    wordplay(i, r) {
      v ??= F(i, r);
      v();
    },
  };
}
export { Ee as init };
