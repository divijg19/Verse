// web/ts/activity_tools.ts
var el = (id) => document.getElementById(id);
var button = (id) => el(id);
var field = (id) => el(id);

// web/ts/status.ts
var node = () => document.getElementById("activity-status");
function statusFor(name) {
  const status = node();
  return status?.dataset.owner === name ? status : null;
}
function announce(name, message) {
  const status = statusFor(name);
  if (status) status.textContent = message;
}

// web/ts/discovery.ts
function discovery(list, today, { saveButton, readIDs }) {
  let day = today();
  const box = document.getElementById("discovery");
  const key = "verse.reader.feature";
  const n = Math.ceil(list.length / 4);
  const pools = {
    any: list,
    new: list.slice(0, n),
    old: list.slice(-n),
    short: [...list].sort((a, b) => a.length - b.length).slice(0, n),
  };
  let current = list[day % list.length];
  try {
    const savedSelection = sessionStorage.getItem(key);
    current = list.find((e) => `${day}:${e.id}` === savedSelection) ?? current;
  } catch {}
  const save = saveButton(button("keep"), () => current.id);
  const previous = [];
  let pool = [];
  let direction = "any";
  function show(entry) {
    current = entry;
    save();
    announce("wander", "");
    box.hidden = false;
    box.querySelector("h2").textContent = entry.title;
    box.querySelector(".passage").textContent = entry.excerpt;
    const date = box.querySelector("time");
    date.dateTime = entry.published;
    date.textContent = new Date(entry.published).toLocaleDateString("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    });
    document.getElementById("read-selection").href = entry.path;
    button("previous").disabled = !previous.length;
    try {
      sessionStorage.setItem(key, `${day}:${entry.id}`);
    } catch {}
  }
  function draw() {
    const seen = direction === "unread" ? readIDs() : null;
    if (seen) pool = pool.filter((e) => !seen.has(e.id));
    if (!pool.length) {
      const choices = seen
        ? list.filter((e) => !seen.has(e.id))
        : pools[direction];
      pool = choices.filter((e) => e !== current);
      if (!pool.length) {
        announce(
          "wander",
          choices.length ? "Only this work matches." : "No unread works.",
        );
        return;
      }
    }
    previous.push(current);
    if (previous.length > 30) previous.shift();
    const pick = Math.floor(Math.random() * pool.length);
    const entry = pool[pick];
    pool[pick] = pool[pool.length - 1];
    pool.pop();
    show(entry);
  }
  button("next").onclick = draw;
  button("previous").onclick = () => {
    const entry = previous.pop();
    if (entry) {
      pool = pool.filter((e) => e !== entry);
      show(entry);
    }
  };
  el("directions").onchange = (event) => {
    direction = event.target.value;
    pool = [];
    draw();
  };
  const resetUnread = () => {
    if (direction === "unread") pool = [];
  };
  window.addEventListener("historycleared", resetUnread);
  window.addEventListener("storage", (event) => {
    if (!event.key || (event.key === "verse.reader.read" && !event.newValue))
      resetUnread();
  });
  document.getElementById("wander-tools").hidden = false;
  if (list.length === 1) {
    button("previous").hidden = button("next").hidden = true;
    document.querySelector("[popovertarget=directions]").hidden = true;
  }
  show(current);
  return () => {
    if (day === today()) return;
    day = today();
    previous.length = 0;
    pool = [];
    direction = "any";
    el("directions").querySelector('[value="any"]').checked = true;
    show(list[day % list.length]);
  };
}

// web/ts/games.ts
function games(list, today) {
  let day = today();
  const challenge = el("challenge"),
    puzzle = el("puzzle"),
    answer = el("answer"),
    link = el("original");
  const check = button("check"),
    hint = button("hint"),
    daily = button("daily"),
    next = button("new-game");
  let missing = false,
    index = 0;
  const tokens = (line) => [...line.matchAll(/\p{L}[\p{L}\p{M}’'-]*/gu)];
  const sources = list.map((entry) => ({
    entry,
    lines: entry.excerpt
      .replace(/(?:\.\.\.|…)$/u, "…")
      .split(
        `
`,
      )
      .map((line) => line.trim())
      .filter((line) => line && !line.endsWith("…")),
  }));
  const fragments = sources.filter(
    (s) => new Set(s.lines.slice(0, 6)).size >= 3,
  );
  const blanks = sources.filter((s) =>
    s.lines.some((line) => tokens(line).length >= 3),
  );
  function start(isDaily) {
    day = today();
    const pool = missing ? blanks : fragments;
    puzzle.replaceChildren();
    answer.textContent = "";
    link.hidden = true;
    check.hidden = missing || !pool.length;
    hint.hidden = next.hidden = daily.hidden = !pool.length;
    if (!pool.length) {
      challenge.textContent = "No suitable excerpts yet.";
      return;
    }
    index = isDaily
      ? day % pool.length
      : (index + 1 + Math.floor(Math.random() * (pool.length - 1))) %
        pool.length;
    next.hidden = pool.length === 1;
    const { entry, lines } = pool[index];
    link.href = entry.path;
    const finish = (message) => {
      answer.textContent = message;
      link.hidden = false;
      hint.hidden = check.hidden = true;
      for (const b of puzzle.querySelectorAll("button")) b.disabled = true;
      link.focus();
    };
    if (missing) {
      const line = lines.find((l) => tokens(l).length >= 3);
      const candidates = tokens(line).slice(1);
      const word = candidates.sort((a, b) => b[0].length - a[0].length)[0];
      const correct = word[0];
      challenge.textContent =
        line.slice(0, word.index) +
        "____" +
        line.slice(word.index + correct.length);
      const alternatives = [
        "silence",
        "garden",
        "morning",
        "shadow",
        "window",
        "river",
        "light",
      ].filter((w) => w !== correct.toLowerCase());
      const offset = index % alternatives.length;
      const choices = [
        alternatives[offset],
        alternatives[(offset + 2) % alternatives.length],
      ];
      choices.splice((index + day) % 3, 0, correct);
      for (const choice of choices) {
        const b = document.createElement("button");
        b.textContent = choice;
        b.onclick = () => {
          challenge.textContent = line;
          finish(
            choice === correct
              ? "Exactly."
              : `The original word was “${correct}”.`,
          );
        };
        puzzle.append(b);
      }
      hint.onclick = () => {
        answer.textContent = `Starts with ${correct.match(/^\P{M}\p{M}*/u)?.[0]}.`;
      };
      return;
    }
    const original = lines.slice(0, 6);
    const order = [...original];
    let seed = day + index;
    for (let i = order.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(
        (isDaily ? seed / 2 ** 32 : Math.random()) * (i + 1),
      );
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.every((line, i) => line === original[i]))
      order.push(order.shift());
    challenge.textContent =
      "Select two lines to swap them into the original order.";
    let selected = -1;
    for (let i = 0; i < order.length; i++) {
      const b = document.createElement("button");
      b.textContent = order[i];
      b.setAttribute("aria-pressed", "false");
      b.draggable = true;
      b.ondragstart = (event) => {
        event.dataTransfer?.setData("text/plain", b.textContent);
        if (selected !== -1 && selected !== i)
          puzzle.children[selected].click();
        if (selected !== i) b.click();
      };
      b.ondragover = (event) => event.preventDefault();
      b.ondragend = () => {
        if (selected === i) b.click();
      };
      b.ondrop = (event) => {
        event.preventDefault();
        if (selected !== -1) b.click();
      };
      b.onclick = () => {
        if (selected < 0) {
          selected = i;
          b.setAttribute("aria-pressed", "true");
          return;
        }
        const first = puzzle.children[selected];
        first.setAttribute("aria-pressed", "false");
        [order[selected], order[i]] = [order[i], order[selected]];
        first.textContent = order[selected];
        b.textContent = order[i];
        selected = -1;
        answer.textContent = "";
      };
      puzzle.append(b);
    }
    hint.onclick = () => {
      const i = order.findIndex((s, i) => s !== original[i]);
      answer.textContent =
        i < 0 ? "All lines are in place." : `Line ${i + 1}: ${original[i]}`;
    };
    check.onclick = () => {
      if (order.every((s, i) => s === original[i]))
        finish(`In the original order · ${entry.title}`);
      else
        answer.textContent =
          "A different arrangement. Try again or take a hint.";
    };
  }
  for (const input of document.querySelectorAll("[name=game]"))
    input.onchange = () => {
      missing = input.value === "missing";
      start(true);
    };
  daily.onclick = () => start(true);
  next.onclick = () => start(false);
  start(true);
  return () => {
    if (day !== today()) start(true);
  };
}

// web/ts/draft.ts
function writing({ cardStudio, fullText, copyText }) {
  const title = field("draft-title"),
    body = el("draft-body"),
    byline = field("byline"),
    persist = field("persist");
  const key = "verse.reader.draft";
  const note = el("storage-note");
  const draft = () => ({
    personal: true,
    title: title.value,
    body: body.value,
    byline: byline.value,
    address: "",
    published: "",
  });
  const hasText = () => !!(body.value || title.value || byline.value);
  const card = el("draft-card");
  const show = cardStudio(card);
  let unavailable = false;
  let lastStored = null;
  function warn(message) {
    unavailable = true;
    note.textContent = message;
    announce("write", message);
  }
  function saved() {
    note.textContent = persist.checked
      ? "Saved in this browser."
      : "Kept in this tab until closed.";
    if (unavailable) announce("write", "");
    unavailable = false;
  }
  function write(target) {
    const raw = hasText()
      ? JSON.stringify({
          title: title.value,
          body: body.value,
          byline: byline.value,
        })
      : null;
    if (raw === null) target.removeItem(key);
    else target.setItem(key, raw);
    return raw;
  }
  function count() {
    el("word-count").textContent =
      `${body.value.match(/\S+/gu)?.length ?? 0} words`;
  }
  function save() {
    count();
    const storage = persist.checked ? "localStorage" : "sessionStorage";
    try {
      const target = window[storage];
      if (persist.checked && target.getItem(key) !== lastStored) {
        persist.checked = false;
        save();
        if (!unavailable) {
          note.textContent =
            "The saved draft changed in another tab. This copy stays in this tab.";
          announce("write", note.textContent);
        }
        return;
      }
      const raw = write(target);
      if (persist.checked) lastStored = raw;
      saved();
    } catch {
      warn("Cannot save changes. Export before leaving.");
    }
  }
  persist.checked = false;
  for (const storage of ["sessionStorage", "localStorage"]) {
    try {
      const raw = window[storage].getItem(key);
      if (raw === null) continue;
      const data = JSON.parse(raw);
      if (
        typeof data.body !== "string" ||
        typeof data.title !== "string" ||
        typeof data.byline !== "string"
      )
        throw Error();
      title.value = data.title;
      body.value = data.body;
      byline.value = data.byline;
      persist.checked = storage === "localStorage";
      if (persist.checked) lastStored = raw;
      unavailable = false;
      announce("write", "");
      break;
    } catch {
      warn("Could not recover a draft. Export before leaving.");
    }
  }
  if (!unavailable) saved();
  count();
  body.onfocus = () => body.scrollIntoView({ block: "nearest" });
  for (const input of [title, body, byline]) input.oninput = save;
  persist.onchange = () => {
    const keeping = persist.checked;
    try {
      const target = keeping ? localStorage : sessionStorage;
      const before = target.getItem(key);
      if (
        keeping &&
        before &&
        !confirm("Replace the draft saved on this device?")
      ) {
        persist.checked = false;
        return;
      }
      const raw = write(target);
      try {
        if (target.getItem(key) !== raw) throw Error();
        if (keeping) sessionStorage.removeItem(key);
        else if (localStorage.getItem(key) === lastStored)
          localStorage.removeItem(key);
      } catch (error) {
        if (target.getItem(key) === raw) {
          if (before === null) target.removeItem(key);
          else target.setItem(key, before);
        }
        throw error;
      }
      lastStored = keeping ? raw : null;
      saved();
    } catch {
      persist.checked = !keeping;
      warn("Unable to change storage. Check browser settings.");
    }
  };
  button("clear-draft").onclick = () => {
    if (hasText() && !confirm("Permanently clear your draft?")) return;
    try {
      sessionStorage.removeItem(key);
      if (persist.checked && localStorage.getItem(key) === lastStored) {
        localStorage.removeItem(key);
        lastStored = null;
      }
      title.value = body.value = byline.value = "";
      show(null);
      count();
      announce("write", "");
      unavailable = false;
      persist.checked = false;
      note.textContent = "Draft cleared.";
    } catch {
      warn("Could not clear browser storage.");
    }
  };
  const focus = button("writing-focus");
  focus.onclick = () => {
    const on = el("write").toggleAttribute("data-expanded");
    focus.textContent = on ? "Done" : "Focus";
    focus.setAttribute("aria-pressed", String(on));
    body.focus();
  };
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      el("write").hasAttribute("data-expanded") &&
      !document.querySelector(":popover-open") &&
      card.hidden
    )
      focus.click();
  });
  const back = button("back-to-draft");
  back.onclick = () => {
    show(null);
    card.hidden = true;
    el("draft").hidden = false;
    body.focus();
  };
  const native = button("share-draft");
  native.hidden = typeof navigator.share !== "function";
  el("draft-export").onclick = async (event) => {
    const action = event.target;
    if (!(action instanceof HTMLButtonElement)) return;
    el("draft-export").hidePopover();
    const work = draft();
    const text = fullText(work);
    if (!work.body.trim() && !work.title.trim()) {
      announce("write", "Write something first.");
      body.focus();
      return;
    }
    const report = (message) => {
      if (!el("write").hidden && card.hidden && !unavailable)
        announce("write", message);
    };
    report("");
    switch (action.id) {
      case "copy-draft":
        report(
          (await copyText(text))
            ? "Copied."
            : "Could not copy. Select the text to copy it.",
        );
        break;
      case "download-draft": {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([text], { type: "text/plain;charset=utf-8" }),
        );
        link.download = "verse.txt";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        break;
      }
      case "share-draft":
        try {
          await navigator.share({ text });
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError"))
            report("Sharing unavailable.");
        }
        break;
      case "make-card":
        el("draft").hidden = true;
        card.hidden = false;
        show(work);
        back.focus();
        break;
    }
  };
  return (verse) => {
    if (verse) {
      if (!card.hidden) back.click();
      if (body.value && !confirm("Append these lines to your draft?")) return;
      body.value +=
        (body.value
          ? `

`
          : "") + verse;
      save();
      body.focus();
    }
    if (unavailable) announce("write", note.textContent);
  };
}
// internal/prompts/words.json
var words_default = {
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
var fragments_default = {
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
function historyOf() {
  const items = [];
  let index = -1;
  return {
    get current() {
      return items[index];
    },
    canMove(step) {
      return !!items[index + step];
    },
    move(step) {
      if (this.canMove(step)) index += step;
    },
    add(value) {
      items.splice(++index, items.length, value);
      if (items.length > 32) {
        items.shift();
        index--;
      }
    },
    clear() {
      items.length = 0;
      index = -1;
    },
  };
}
function pick(values, random) {
  return values[Math.floor(random() * values.length)];
}
var key = (text) => text.normalize().toLowerCase();
function composition(style, random = Math.random) {
  const source = style === "Words" ? words_default : fragments_default;
  const pool = Object.entries(source).flatMap(([tone, groups]) =>
    Object.entries(groups).flatMap(([kind, texts]) =>
      texts.map((text) => ({ tone, kind, text })),
    ),
  );
  const history = historyOf();
  function redraw(index, tone = history.current?.tone ?? "Any") {
    const old = history.current?.slots ?? [];
    const slots = old.slice();
    const changing = (i) =>
      !old[i]?.locked && (index === undefined || i === index);
    if (![0, 1, 2].some(changing)) return;
    const kinds = new Set(
      old.filter((_, i) => !changing(i)).map((s) => s.kind),
    );
    const used = new Set(old.map((s) => key(s.text)));
    for (let i = 0; i < 3; i++) {
      if (!changing(i)) continue;
      const choices = pool.filter(
        (s) => (tone === "Any" || tone === s.tone) && !used.has(key(s.text)),
      );
      const varied = choices.filter((s) => !kinds.has(s.kind));
      const { text, kind } = pick(varied.length ? varied : choices, random);
      slots[i] = { text, kind, locked: false };
      used.add(key(text));
      kinds.add(kind);
    }
    history.add({ slots, tone });
  }
  redraw();
  return {
    history,
    redraw,
    get draw() {
      return history.current;
    },
    get text() {
      return this.draw.slots
        .map((s) => s.text)
        .join(
          style === "Words"
            ? " · "
            : `
`,
        );
    },
    lock(index, locked) {
      const slots = this.draw.slots;
      slots[index] = { ...slots[index], locked };
    },
    edit(index, input) {
      const text = input.trim();
      if (!text) return "Enter some text.";
      if (style === "Words" && /\s/u.test(text))
        return "Use Fragments for more than one word.";
      if (Array.from(text).length > (style === "Words" ? 32 : 80))
        return "Please shorten this entry.";
      if (
        this.draw.slots.some((s, i) => i !== index && key(s.text) === key(text))
      )
        return "Already in this set.";
      const slots = this.draw.slots.slice();
      slots[index] = { text, kind: "custom", locked: true };
      history.add({ ...this.draw, slots });
      return "";
    },
  };
}

// web/ts/inkling.ts
function wordSets() {
  return {
    style: "Words",
    Words: composition("Words"),
    Fragments: composition("Fragments"),
  };
}
function bindWords(sets, again, changed) {
  const line = document.querySelector(".composition");
  const slots = [...line.querySelectorAll("button")];
  const current = () => sets[sets.style];
  const rows = [...el("locks").querySelectorAll(".word-row")].map((row, i) => {
    const label = row.querySelector("label");
    const lock = label.querySelector("input");
    const input = row.querySelector("[type=text]");
    const [edit, save, cancel] = row.querySelectorAll("button");
    function editing(on) {
      label.hidden = edit.hidden = on;
      input.hidden = save.hidden = cancel.hidden = !on;
      input.setCustomValidity("");
      input.value = on ? current().draw.slots[i].text : "";
      if (on) {
        input.focus();
        input.select();
      }
    }
    edit.onclick = () => {
      render();
      editing(true);
    };
    cancel.onclick = () => {
      editing(false);
      edit.focus();
    };
    save.onclick = () => {
      input.setCustomValidity(current().edit(i, input.value));
      if (!input.reportValidity()) return;
      render();
      edit.focus();
    };
    input.oninput = () => input.setCustomValidity("");
    input.onkeydown = (event) => {
      if (event.isComposing) return;
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        (event.key === "Escape" ? cancel : save).click();
      }
    };
    lock.onchange = () => {
      current().lock(i, lock.checked);
      render();
    };
    slots[i].onclick = () => {
      current().redraw(i);
      render();
    };
    return () => {
      editing(false);
      const { text, locked } = current().draw.slots[i];
      label.querySelector("span").textContent = label.querySelector("svg")
        ? text
        : `Lock ${text}`;
      lock.setAttribute("aria-label", `Lock ${text}`);
      lock.checked = locked;
      input.setAttribute("aria-label", `Replacement for ${text}`);
      edit.setAttribute("aria-label", `Edit ${text}`);
      const slot = slots[i];
      slot.disabled = locked;
      slot.setAttribute(
        "aria-label",
        locked ? `${text}, locked` : `Change ${text}`,
      );
      if (slot.textContent !== text) slot.textContent = text;
    };
  });
  function render() {
    const { history, draw } = current();
    const fragments = sets.style === "Fragments";
    line.classList.toggle("fragments", fragments);
    const separator = fragments
      ? `
`
      : " · ";
    for (const node of line.childNodes)
      if (node.nodeType === Node.TEXT_NODE && node.textContent !== separator)
        node.textContent = separator;
    el("inkling-hint").textContent = fragments
      ? "Three ideas to write from."
      : "Three words to write from.";
    rows.forEach((sync) => sync());
    again.disabled = draw.slots.every((s) => s.locked);
    button("prompt-back").disabled = !history.canMove(-1);
    button("prompt-forward").disabled = !history.canMove(1);
    changed();
  }
  return {
    setStyle(style) {
      sets.style = style;
      render();
    },
    render,
    get text() {
      return current().text;
    },
    next(tone) {
      current().redraw(undefined, tone);
      render();
    },
    move(step) {
      current().history.move(step);
      render();
    },
    reset() {
      Object.assign(sets, wordSets());
      render();
    },
  };
}
function inkling(copy, send, announce) {
  let revision = 0;
  const again = button("again");
  const sets = wordSets();
  const tone = document.querySelector('[popovertarget="word-tone"]');
  const style = document.querySelector('[popovertarget="word-style"]');
  const lock = document.querySelector('[popovertarget="word-locks"]');
  const choices = document.querySelectorAll("#word-tools input[type=radio]");
  const words = bindWords(sets, again, () => {
    const draw = sets[sets.style].draw;
    for (const choice of choices)
      choice.checked =
        choice.value === (choice.name === "tone" ? draw.tone : sets.style);
    tone.disabled = again.disabled;
    tone.classList.toggle("chosen", draw.tone !== "Any");
    style.classList.toggle("chosen", sets.style !== "Words");
    const count = draw.slots.filter((s) => s.locked).length;
    lock.textContent = count ? `Lock · ${count}` : "Lock";
    lock.classList.toggle("chosen", count > 0);
    revision++;
    announce("");
  });
  again.onclick = () => words.next();
  for (const choice of choices) {
    choice.onchange = () => {
      if (choice.name === "tone") words.next(choice.value);
      else words.setStyle(choice.value);
    };
    choice.onclick = (event) => {
      if (event.detail) choice.closest("[popover]").hidePopover();
    };
    choice.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        choice.click();
        choice.closest("[popover]").hidePopover();
      }
    };
  }
  const close = () => el("word-options").hidePopover();
  button("prompt-back").onclick = () => {
    words.move(-1);
    close();
  };
  button("prompt-forward").onclick = () => {
    words.move(1);
    close();
  };
  button("prompt-reset").onclick = () => {
    words.reset();
    close();
  };
  button("copy-words").onclick = async () => {
    el("word-options").hidePopover();
    const token = ++revision;
    const copied = await copy(words.text);
    if (revision === token) announce(copied ? "Copied." : "Could not copy.");
  };
  button("send-words").onclick = () => {
    el("word-options").hidePopover();
    send(words.text);
  };
  words.render();
  el("word-tools").hidden = false;
}

// web/ts/activities.ts
function init(tools) {
  let ready = false;
  let editor, refreshGame, refreshDiscovery;
  return {
    words(send, announce) {
      if (!ready) inkling(tools.copyText, send, announce);
      ready = true;
    },
    write(verse) {
      editor ??= writing(tools);
      editor(verse);
    },
    wander(list, today) {
      refreshDiscovery ??= discovery(list, today, tools);
      refreshDiscovery();
    },
    wordplay(list, today) {
      refreshGame ??= games(list, today);
      refreshGame();
    },
  };
}
export { init };
