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

// web/ts/activities.ts
function init(tools) {
  let editor, refreshGame, refreshDiscovery;
  return {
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
