(() => {
  // web/ts/reading.ts
  function get(key) {
    try {
      return localStorage.getItem(`verse.reader.${key}`) ?? "";
    } catch {
      return "";
    }
  }
  function put(key, value) {
    try {
      localStorage.setItem(`verse.reader.${key}`, value);
      return true;
    } catch {
      return false;
    }
  }
  function ids(key) {
    return get(key).split(",").filter(Boolean);
  }
  var entriesRequest;
  function collection() {
    return (entriesRequest ??= loadCollection().catch((error) => {
      entriesRequest = undefined;
      throw error;
    }));
  }
  async function loadCollection() {
    const index = new URL(document.body.dataset.index, location.href);
    const response = await fetch(index);
    if (!response.ok) throw new Error("Collection unavailable");
    const { entries } = await response.json();
    return entries.filter(
      (e) =>
        e.path === new URL(`w/${encodeURIComponent(e.id)}`, index).pathname,
    );
  }
  function preferences() {
    const root = document.documentElement;
    document.querySelector(".reading-tools").hidden = false;
    const remember = document.querySelector("#remember");
    remember.checked = get("remember") !== "off";
    remember.onchange = () => {
      const stored = put("remember", remember.checked ? "on" : "off");
      if (!remember.checked) document.querySelector("#clear-history").click();
      if (!stored) status.textContent = "Could not save this preference.";
    };
    const prefs = document.querySelector("#preferences");
    const status = prefs.querySelector("#preference-status");
    const radios = prefs.querySelectorAll("input[type=radio]");
    for (const radio of radios) {
      if (get(radio.name) === radio.value) radio.checked = true;
      if (radio.checked) root.dataset[radio.name] = radio.value;
      radio.onchange = () => {
        root.dataset[radio.name] = radio.value;
        status.textContent = put(radio.name, radio.value)
          ? ""
          : "Applied for this page only.";
      };
    }
    document.querySelector("#clear-history").onclick = () => {
      const cleared = put("history", "");
      status.textContent =
        put("read", "") && cleared
          ? "Reading history cleared."
          : "Storage unavailable.";
      window.dispatchEvent(new Event("historycleared"));
    };
    document.querySelector("#reset").onclick = () => {
      remember.checked = true;
      let stored = put("remember", "on");
      for (const radio of radios)
        if (radio.defaultChecked) {
          radio.checked = true;
          root.dataset[radio.name] = radio.value;
          stored = put(radio.name, radio.value) && stored;
        }
      status.textContent = stored
        ? "Preferences reset."
        : "Reset for this page only.";
    };
    const focus = document.querySelector("#focus");
    if (!focus) return;
    let beforeFocus = 0;
    let focusStart = 0;
    focus.onclick = () => {
      const region = document.querySelector(".reading");
      const top = region.scrollTop;
      const atEnd =
        top > 0 && region.scrollHeight - region.clientHeight - top < 1;
      const active = root.toggleAttribute("data-focus");
      if (active) {
        beforeFocus = top;
        region.scrollTop = top;
        focusStart = region.scrollTop;
      } else {
        region.scrollTop =
          top === focusStart ? beforeFocus : atEnd ? region.scrollHeight : top;
      }
      focus.setAttribute("aria-pressed", String(active));
      focus.textContent = active ? "Leave focus" : "Focus";
    };
    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        root.hasAttribute("data-focus") &&
        !document.querySelector(":popover-open")
      )
        focus.click();
    });
  }
  function workTools(id) {
    const history2 = ids("history").filter((item) => item !== id);
    if (get("remember") !== "off") {
      const read = readIDs();
      read.add(id);
      put("read", [...read].join(","));
      put("history", [id, ...history2].slice(0, 500).join(","));
    }
    saveButton(document.querySelector("#save"), () => id);
    const back = document.querySelector(".public-rail--right a");
    if (
      document.referrer.split("?")[0] === back.href &&
      window.history.length > 1
    )
      back.onclick = (event) => {
        if (
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault();
          window.history.back();
        }
      };
    const another = document.querySelector("#another");
    if (!another) return;
    another.onclick = async () => {
      another.disabled = true;
      another.textContent = "Loading…";
      try {
        const others = (await collection()).filter((e) => e.id !== id);
        const recent = new Set(ids("history").slice(0, 5));
        const fresh = others.filter((e) => !recent.has(e.id));
        const choices = fresh.length ? fresh : others;
        const next = choices[Math.floor(Math.random() * choices.length)];
        if (next) {
          another.textContent = "Another";
          location.assign(next.path);
        } else another.textContent = "No other works yet";
      } catch {
        another.textContent = "Try again";
      } finally {
        another.disabled = false;
      }
    };
  }
  function initReading() {
    document.addEventListener("focusin", (event) => {
      const panel = document.querySelector(":popover-open");
      const next = event.target;
      if (
        panel &&
        next instanceof Element &&
        !panel.contains(next) &&
        next.getAttribute("popovertarget") !== panel.id
      ) {
        panel.hidePopover();
      }
    });
    for (const trigger of document.querySelectorAll("[popovertarget]")) {
      const panel = document.getElementById(
        trigger.getAttribute("popovertarget"),
      );
      panel?.addEventListener("toggle", () =>
        trigger.toggleAttribute("data-open", panel.matches(":popover-open")),
      );
    }
    preferences();
    const id = document.querySelector("[data-work]")?.dataset.id;
    if (id) workTools(id);
  }
  function readIDs() {
    return new Set([...ids("history"), ...ids("read")]);
  }
  function saveButton(save, current) {
    const sync = () => {
      const id = current();
      const saved = ids("saved").includes(id);
      save.setAttribute("aria-pressed", String(saved));
      save.textContent = saved ? "Saved" : "Save";
    };
    sync();
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", (event) => {
      if (!event.key || event.key === "verse.reader.saved") sync();
    });
    save.onclick = () => {
      const id = current();
      const saved = new Set(ids("saved"));
      if (!saved.delete(id)) saved.add(id);
      if (put("saved", [...saved].join(","))) sync();
      else save.textContent = "Storage unavailable";
    };
    return sync;
  }

  // web/ts/share_card.ts
  async function copyText(text, container = document.body) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "0";
    field.style.opacity = "0";
    const previous = document.activeElement;
    container.appendChild(field);
    field.focus({ preventScroll: true });
    field.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    field.remove();
    if (previous instanceof HTMLElement && previous.isConnected) {
      previous.focus({ preventScroll: true });
    }
    return copied;
  }
  var titleFont = 'italic 44px Georgia, Cambria, "Times New Roman", serif';
  var bodyFont = '28px Georgia, Cambria, "Times New Roman", serif';
  var metaFont = "18px ui-sans-serif, system-ui, sans-serif";
  var graphemes;
  function wrap(ctx, text, maxWidth, limit) {
    const lines = [];
    for (const paragraph of text.split(
      `
`,
      limit + 1,
    )) {
      if (lines.length > limit) break;
      if (paragraph.trim() === "") {
        lines.push("");
        continue;
      }
      let line = "";
      for (const [word] of paragraph.matchAll(/\s+|\S+/gu)) {
        const candidate = line + word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line !== "") {
          lines.push(line);
          if (lines.length > limit) return lines;
          line = "";
        }
        if (ctx.measureText(word).width <= maxWidth) {
          line = word;
          continue;
        }
        let fragment = "";
        if (typeof Intl.Segmenter === "function")
          graphemes ??= new Intl.Segmenter(undefined, {
            granularity: "grapheme",
          });
        for (const part of graphemes?.segment(word) ?? word) {
          const character = typeof part === "string" ? part : part.segment;
          if (
            ctx.measureText(fragment + character).width > maxWidth &&
            fragment
          ) {
            lines.push(fragment);
            if (lines.length > limit) return lines;
            fragment = "";
          }
          fragment += character;
        }
        line = fragment;
      }
      if (line !== "") {
        lines.push(line);
      }
    }
    return lines;
  }
  function renderCard(work, options) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = options?.height ?? 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("this browser cannot draw a card");
    }
    const light = options?.paper === "ivory";
    ctx.fillStyle = light
      ? "#f8f3e8"
      : options?.paper === "plum"
        ? "#3e2035"
        : "#17151e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const inset = 96;
    const width = canvas.width - inset * 2;
    const x = options?.center ? canvas.width / 2 : inset;
    ctx.textAlign = options?.center ? "center" : "left";
    ctx.fillStyle = light ? "#765398" : "#dbc4fc";
    ctx.font = metaFont;
    if (!work.personal) ctx.fillText("V E R S E", x, inset + 6);
    ctx.fillStyle = light ? "#29242b" : "#f2f0ec";
    ctx.font = options?.sans ? "44px system-ui" : titleFont;
    const titleLines =
      work.personal && !work.title
        ? []
        : wrap(ctx, work.title || "Untitled", width, 2);
    canvas.dataset.titleCut = String(titleLines.length > 2);
    let y = work.personal ? inset + 22 : inset + 88;
    for (const line of titleLines.slice(0, 2)) {
      ctx.fillText(line, x, y);
      y += 58;
    }
    y += 18;
    ctx.fillStyle = light ? "#39303c" : "#e6ded7";
    ctx.font = options?.sans ? "28px system-ui" : bodyFont;
    const room = Math.max(0, Math.floor((canvas.height - inset - y - 90) / 42));
    const bodyLines = wrap(ctx, work.body, width, room);
    for (const line of bodyLines.slice(0, room)) {
      ctx.fillText(line, x, y);
      y += 42;
    }
    const partial =
      options?.excerpt || titleLines.length > 2 || bodyLines.length > room;
    canvas.dataset.excerpt = String(partial);
    ctx.fillStyle = light ? "#635673" : "#c2b8ce";
    ctx.font = metaFont;
    const footer = work.personal
      ? (work.byline ?? "")
      : work.published || work.address;
    ctx.fillText(
      [partial ? "Excerpt" : "", footer].filter(Boolean).join("   ·   "),
      x,
      canvas.height - inset,
      width,
    );
    if (options)
      ctx.fillText(work.address, x, canvas.height - inset + 36, width);
    return canvas;
  }
  function savePNG(work, preview) {
    let canvas;
    try {
      canvas = preview ?? renderCard(work);
    } catch {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "verse-card.png";
        document.body.appendChild(link);
        link.click();
        link.remove();
        queueMicrotask(() => URL.revokeObjectURL(url));
        resolve(true);
      }, "image/png");
    });
  }

  // web/ts/studio.ts
  function fullText(work) {
    return (
      (work.title
        ? work.title +
          `

`
        : "") +
      work.body +
      (work.byline
        ? `

— ` + work.byline
        : "")
    );
  }
  function wireActions(actions, currentWork, report, currentCard) {
    const native = typeof navigator.share === "function";
    for (const action of ["native", "image"]) {
      if (
        action === "native"
          ? !native
          : !currentCard ||
            typeof ClipboardItem === "undefined" ||
            typeof navigator.clipboard?.write !== "function"
      )
        continue;
      const extra = document.createElement("button");
      extra.type = "button";
      extra.className = "share-action";
      extra.textContent = action === "native" ? "Share…" : "Copy image";
      extra.dataset.shareAction = action;
      (actions.querySelector("#export-card") ?? actions).append(extra);
    }
    actions.addEventListener("click", async (event) => {
      const button = event.target;
      if (!(button instanceof HTMLButtonElement)) return;
      const work = currentWork();
      if (!work) return;
      const action = button.dataset.shareAction;
      if (button.disabled) return;
      button.closest("[popover]")?.hidePopover();
      let message;
      switch (action) {
        case "native":
          try {
            await navigator.share(
              work.personal
                ? { text: fullText(work) }
                : { title: work.title, url: work.address },
            );
            message = "Shared.";
          } catch (error) {
            message =
              error instanceof DOMException && error.name === "AbortError"
                ? ""
                : "Sharing unavailable.";
          }
          break;
        case "image":
          try {
            const canvas = currentCard?.();
            if (!canvas) throw new Error();
            const image = new Promise((resolve, reject) =>
              canvas.toBlob(
                (blob) => (blob ? resolve(blob) : reject()),
                "image/png",
              ),
            );
            await navigator.clipboard.write([
              new ClipboardItem({ "image/png": image }),
            ]);
            message = "Image copied.";
          } catch {
            message = "Could not copy the image. Try Card Export.";
          }
          break;
        case "text":
          message = (await copyText(fullText(work)))
            ? "Text copied."
            : "Could not copy the text. You can select it on the work page.";
          break;
        case "link":
          message = (await copyText(work.address))
            ? "Link copied."
            : "Could not copy the link. You can copy it from the work page.";
          break;
        case "card":
          message = (await savePNG(work, currentCard?.()))
            ? "Card download started."
            : "This browser could not export the card.";
          break;
        default:
          return;
      }
      if (currentWork() === work) report(message);
    });
  }
  function cardStudio(studio) {
    const preview = studio.querySelector("[data-studio-preview]");
    const image = preview.querySelector("[data-studio-image]");
    const actions = studio.querySelector("[data-reader-actions]");
    const status = studio.querySelector("[data-share-status]");
    let work = null;
    let lines = [];
    let card;
    wireActions(
      actions,
      () => work,
      (message) => {
        status.textContent = message;
      },
      () => card,
    );
    const cardButtons = actions.querySelectorAll(
      '[data-share-action="card"],[data-share-action="image"]',
    );
    const options = studio.querySelector(".card-options");
    const field = (name) => options.querySelector(`[name="${name}"]:checked`);
    const selection = options.querySelector("#selection");
    const first = options.querySelector("#first"),
      last = options.querySelector("#last");
    function draw() {
      if (!work) return;
      card = undefined;
      image.replaceChildren();
      preview.hidden = true;
      for (const button of cardButtons) button.disabled = true;
      if (
        !first.validity.valid ||
        !last.validity.valid ||
        !first.value ||
        !last.value ||
        +first.value > +last.value
      ) {
        selection.textContent =
          status.textContent = `Choose lines from 1 to ${last.max}, in order.`;
        return;
      }
      try {
        const selected = lines.slice(+first.value - 1, +last.value);
        const body = selected.join(`
`);
        selection.textContent = body;
        if (work.body.trim() && !body.trim()) {
          status.textContent = "Choose lines containing text.";
          return;
        }
        card = renderCard(
          { ...work, body },
          {
            height: +field("shape").value,
            paper: field("paper").value,
            center: field("align").value === "center",
            sans: field("card-type").value === "sans",
            excerpt: selected.length < lines.length,
          },
        );
        card.setAttribute("role", "img");
        card.setAttribute("aria-label", `Share card preview for ${work.title}`);
        image.replaceChildren(card);
        preview.hidden = false;
        preview.querySelector("figcaption").textContent =
          `${card.dataset.titleCut === "true" ? "Title shortened · " : ""}${card.dataset.excerpt === "true" ? "Excerpt" : "Full work"} · ${card.width} × ${card.height} PNG`;
        for (const button of cardButtons) button.disabled = false;
        status.textContent = "";
      } catch {
        status.textContent = work.personal
          ? "Card preview unavailable. You can still export the text."
          : "Card preview unavailable. You can still copy the text or link.";
      }
    }
    options.oninput = draw;
    options.querySelector("#whole").onclick = () => {
      first.value = "1";
      last.value = last.max;
      draw();
    };
    return (next) => {
      work = next;
      lines =
        next?.body.split(`
`) ?? [];
      card = undefined;
      image.replaceChildren();
      preview.hidden = actions.hidden = options.hidden = true;
      selection.textContent = status.textContent = "";
      if (!work) return;
      first.max = last.max = last.value = String(lines.length);
      first.value = "1";
      options.hidden = false;
      draw();
      actions.hidden = false;
    };
  }

  // web/ts/status.ts
  var node = () => document.getElementById("activity-status");
  function enterActivity(name) {
    const status = node();
    if (!status) return;
    status.dataset.owner = name;
    status.textContent = "";
  }
  function statusFor(name) {
    const status = node();
    return status?.dataset.owner === name ? status : null;
  }
  function announce(name, message) {
    const status = statusFor(name);
    if (status) status.textContent = message;
  }

  // web/ts/about.ts
  function introduction(cover) {
    const dialog = cover.querySelector("#about");
    const trigger = cover.querySelector(".opening");
    const tabs = [...dialog.querySelectorAll('[role="tab"]')];
    const pages = dialog.querySelector(".about-pages");
    function select(index) {
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.tabIndex = selected ? 0 : -1;
        tab.setAttribute("aria-selected", String(selected));
        document.getElementById(tab.getAttribute("aria-controls")).hidden =
          !selected;
      });
      pages.scrollTop = 0;
      tabs[index].focus();
    }
    tabs.forEach((tab, i) => {
      const page = document.getElementById(tab.getAttribute("aria-controls"));
      page.setAttribute("role", "tabpanel");
      page.setAttribute("aria-labelledby", tab.id);
      page.tabIndex = 0;
      tab.onclick = () => select(i);
      tab.onkeydown = (event) => {
        let next = i;
        switch (event.key) {
          case "ArrowLeft":
            next--;
            break;
          case "ArrowRight":
            next++;
            break;
          case "Home":
            next = 0;
            break;
          case "End":
            next = tabs.length - 1;
            break;
          default:
            return;
        }
        event.preventDefault();
        select((next + tabs.length) % tabs.length);
      };
    });
    tabs[0].parentElement.hidden = false;
    dialog.removeAttribute("popover");
    trigger.removeAttribute("popovertarget");
    trigger.onclick = () => {
      dialog.showModal();
      select(0);
    };
    for (const close of dialog.querySelectorAll("[popovertargetaction=hide]")) {
      close.removeAttribute("popovertarget");
      close.onclick = () => dialog.close();
    }
    dialog.onclick = (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    };
    const activities = dialog.querySelector("[data-try-activities]");
    activities.hidden = false;
    for (const button of activities.querySelectorAll("button")) {
      button.onclick = () => {
        dialog.close();
        const mode = cover.querySelector(
          `[name=mode][value="${button.value}"]`,
        );
        mode.click();
        mode.focus();
      };
    }
    const portfolios = dialog.querySelector("[data-portfolios]");
    if (portfolios) {
      portfolios.hidden = false;
      portfolios.onclick = () => {
        dialog.close();
        const brand = document.querySelector(".brand-pill");
        brand.focus();
        brand.click();
      };
    }
  }

  // web/ts/home.ts
  function today() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  }
  function home(cover) {
    introduction(cover);
    const get = (id) => document.getElementById(id);
    const modes = cover.querySelectorAll("[name=mode]");
    const saved = document.querySelector("[data-saved]");
    const homeNav = document.querySelector("[data-home-nav]");
    const back = get("return-home");
    homeNav.hidden = !saved;
    const moduleFailed = new Error("Activities unavailable");
    let activities;
    function load() {
      return (activities ??= import(cover.dataset.activities)
        .then((m) =>
          m.init({ cardStudio, copyText, fullText, saveButton, readIDs }),
        )
        .catch(() => {
          throw moduleFailed;
        }));
    }
    let request = 0;
    const welcome = get("welcome");
    back.onclick = () => {
      const active = cover.querySelector("[name=mode]:checked");
      if (!get("draft-card").hidden) get("back-to-draft").click();
      if (get("write").hasAttribute("data-expanded"))
        get("writing-focus").click();
      open("welcome");
      active?.focus();
    };
    async function open(name, verse) {
      const token = ++request;
      enterActivity(name);
      for (const input of modes) {
        input.checked = input.value === name;
        get(input.value).hidden = true;
      }
      welcome.hidden = name !== "welcome";
      back.hidden = !welcome.hidden;
      if (saved) saved.hidden = welcome.hidden;
      homeNav.hidden = !saved && back.hidden;
      if (!welcome.hidden) return;
      const loading = window.setTimeout(() => {
        if (token === request) announce(name, "Loading…");
      }, 180);
      try {
        const stage = get(name);
        switch (stage.dataset.activity) {
          case "words": {
            stage.hidden = false;
            const tools = await load();
            if (token !== request) return;
            announce(name, "");
            tools.words(
              (text) => void open("write", text),
              (message) => announce(name, message),
            );
            return;
          }
          case "write":
          case "wander":
          case "games": {
            const [tools, list] = await Promise.all([
              load(),
              stage.dataset.activity === "write"
                ? Promise.resolve([])
                : collection(),
            ]);
            if (token !== request) return;
            announce(name, "");
            stage.hidden = false;
            if (stage.dataset.activity === "write") tools.write(verse);
            else if (stage.dataset.activity === "games")
              tools.wordplay(list, today);
            else if (list.length) tools.wander(list, today);
            else announce(name, "Nothing published yet.");
            return;
          }
          default:
            announce(name, "Unsupported activity.");
        }
      } catch (error) {
        if (token === request) {
          if (name !== "inkling") get(name).hidden = true;
          announce(name, "Unavailable right now. ");
          const retry = document.createElement("button");
          const reload = error === moduleFailed;
          retry.textContent = reload ? "Reload page" : "Retry";
          retry.onclick = () =>
            reload ? location.reload() : void open(name, verse);
          statusFor(name)?.append(retry);
        }
      } finally {
        clearTimeout(loading);
      }
    }
    for (const input of modes) input.onchange = () => void open(input.value);
    cover.querySelector(".modes").hidden = false;
  }

  // web/ts/calendar.ts
  function calendar(dates, select, restored = "") {
    const panel = document.querySelector("#calendar");
    const toggle = document.querySelector("#toggle-calendar");
    let selected = restored;
    const apply = (value) => {
      selected = value;
      toggle.textContent = value || "Calendar";
      toggle.setAttribute("aria-pressed", String(Boolean(value)));
      select(value);
      panel.hidePopover();
    };
    const months = [...new Set(dates.map((date) => date.slice(0, 7)))];
    const counts = new Map();
    for (const date of dates) counts.set(date, (counts.get(date) ?? 0) + 1);
    const month = document.createElement("select");
    month.setAttribute("aria-label", "Publication month");
    for (const key of months)
      month.add(
        new Option(
          new Date(`${key}-01T12:00:00Z`).toLocaleString("en", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }),
          key,
        ),
      );
    const grid = document.createElement("div");
    const clear = document.createElement("button");
    clear.textContent = "All dates";
    panel.append(month, clear, grid);
    function render() {
      grid.replaceChildren();
      for (const name of ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]) {
        const day = document.createElement("span");
        day.textContent = name;
        grid.append(day);
      }
      const date = new Date(`${month.value}-01T00:00:00Z`);
      for (let i = 0; i < date.getUTCDay(); i++)
        grid.append(document.createElement("span"));
      while (date.toISOString().startsWith(month.value)) {
        const key = date.toISOString().slice(0, 10);
        const count = counts.get(key);
        const day = document.createElement(count ? "button" : "span");
        day.textContent = String(date.getUTCDate());
        if (count) {
          day.setAttribute(
            "aria-label",
            `${key}, ${count} ${count === 1 ? "work" : "works"}`,
          );
          day.setAttribute("aria-pressed", String(key === selected));
          day.onclick = () => {
            reset();
            day.setAttribute("aria-pressed", "true");
            apply(key);
          };
        }
        grid.append(day);
        date.setUTCDate(date.getUTCDate() + 1);
      }
    }
    function reset() {
      grid
        .querySelector("[aria-pressed=true]")
        ?.setAttribute("aria-pressed", "false");
    }
    if (restored && counts.has(restored)) {
      toggle.textContent = restored;
      toggle.setAttribute("aria-pressed", "true");
      month.value = restored.slice(0, 7);
    }
    render();
    clear.onclick = () => {
      reset();
      apply("");
    };
    month.onchange = render;
  }

  // web/ts/archive.ts
  function initArchive() {
    const field = document.querySelector("[data-archive-search]");
    const input = field?.querySelector("input");
    const status = field?.querySelector('[role="status"]');
    const list = document.querySelector("#archive-results");
    const more = document.querySelector(".archive-more");
    if (!field || !input || !status || !list || !more) return;
    const rows = Array.from(list.querySelectorAll(".archive-entry"), (row) => {
      const title = row.querySelector(".work-title");
      const excerpt = row.querySelector(".work-excerpt");
      return {
        row,
        id: row.dataset.id,
        length: Number(row.dataset.length),
        date: row.querySelector("time").dateTime,
        title,
        excerpt,
        searchable: `${title?.textContent ?? ""} ${excerpt?.textContent ?? ""}`,
      };
    });
    const order = document.querySelector("#order");
    const shelf = document.querySelector("#shelf");
    const privacy = document.querySelector(".privacy");
    const results = document.querySelector(".results");
    const restored = window.history.state?.archive;
    if (restored) {
      input.value = restored.query;
      order.value = restored.order;
    }
    let date = rows.some((row) => row.date === restored?.date)
      ? restored.date
      : "";
    if (["#saved", "#history", "#unread"].includes(location.hash))
      shelf.value = location.hash.slice(1);
    window.addEventListener("pagehide", () => {
      window.history.replaceState(
        {
          archive: {
            query: input.value,
            order: order.value,
            date,
            shown,
            top: results.scrollTop,
          },
        },
        "",
      );
    });
    const pageSize = 40;
    let matches = [];
    let ordered = rows;
    let ordering = "recent";
    let shown = 0;
    let highlight = null;
    const showMore = () => {
      const end = Math.min(matches.length, shown + pageSize);
      const batch = document.createDocumentFragment();
      for (const { row, excerpt } of matches.slice(shown, end)) {
        batch.append(row);
        if (!highlight) continue;
        const text = excerpt?.textContent ?? "";
        const found = [...text.matchAll(highlight)];
        if (!excerpt || found.length === 0) continue;
        const content = document.createDocumentFragment();
        let offset = 0;
        for (const match of found) {
          content.append(text.slice(offset, match.index));
          const mark = document.createElement("mark");
          mark.textContent = match[0];
          content.append(mark);
          offset = match.index + match[0].length;
        }
        content.append(text.slice(offset));
        excerpt.replaceChildren(content);
      }
      list.append(batch);
      shown = end;
      more.hidden = shown === matches.length;
      status.textContent = shown
        ? `${shown} of ${matches.length} ${matches.length === 1 ? "match" : "matches"} shown`
        : input.value.trim()
          ? `Nothing matches “${input.value.trim()}”.`
          : "No works here yet.";
    };
    const filter = () => {
      results.scrollTop = 0;
      for (const { excerpt } of matches.slice(0, shown)) {
        if (excerpt?.firstElementChild)
          excerpt.textContent = excerpt.textContent;
      }
      const query = input.value.trim();
      shown = 0;
      const filtered = Boolean(query || date || shelf.value !== "all");
      list.toggleAttribute("data-filtered", filtered);
      list.toggleAttribute("data-sorted", order.value !== "recent");
      privacy.hidden = shelf.value === "all";
      const sort = shelf.value === "history" ? "history" : order.value;
      order.disabled = sort === "history";
      if (sort !== ordering) {
        ordering = sort;
        if (sort === "history") {
          const byID = new Map(rows.map((row) => [row.id, row]));
          ordered = [];
          for (const id of ids("history")) {
            const row = byID.get(id);
            if (row) {
              ordered.push(row);
              byID.delete(id);
            }
          }
        } else {
          ordered =
            sort === "short"
              ? [...rows].sort((a, b) => a.length - b.length)
              : sort === "oldest"
                ? [...rows].reverse()
                : rows;
        }
      }
      list.replaceChildren();
      if (!filtered) {
        matches = ordered;
        highlight = null;
        showMore();
        if (more.hidden) status.textContent = "";
        return;
      }
      const seen = shelf.value === "unread" ? readIDs() : null;
      const saved = shelf.value === "saved" ? new Set(ids("saved")) : null;
      const literal = query
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\s+/g, "\\s+");
      const search = new RegExp(literal, "iu");
      highlight = query ? new RegExp(literal, "giu") : null;
      matches = ordered.filter(
        (item) =>
          (!date || item.date === date) &&
          search.test(item.searchable) &&
          (!saved || saved.has(item.id)) &&
          !seen?.has(item.id),
      );
      showMore();
    };
    calendar(
      rows.map((row) => row.date),
      (value) => {
        date = value;
        filter();
      },
      date,
    );
    order.onchange = filter;
    shelf.onchange = () => {
      history.replaceState(
        null,
        "",
        shelf.value === "all" ? location.pathname : `#${shelf.value}`,
      );
      filter();
    };
    window.addEventListener("historycleared", refresh);
    window.addEventListener("storage", (event) => {
      if (
        shelf.value !== "all" &&
        (!event.key || /^verse\.reader\.(saved|history|read)$/.test(event.key))
      )
        refresh();
    });
    function refresh() {
      if (ordering === "history") ordering = "";
      const old = shown,
        top = results.scrollTop;
      filter();
      while (shown < matches.length && shown < old) showMore();
      results.scrollTop = top;
    }
    window.addEventListener("pageshow", (event) => {
      if (event.persisted && shelf.value !== "all") refresh();
    });
    input.addEventListener("input", filter);
    more.addEventListener("click", () => {
      const firstAdded = matches[shown]?.title;
      showMore();
      firstAdded?.focus();
    });
    filter();
    while (shown < matches.length && shown < restored?.shown) showMore();
    field.hidden = false;
    if (restored) results.scrollTop = restored.top;
  }

  // web/ts/share_studio.ts
  function readWork(article) {
    const title = article?.querySelector("h1")?.textContent;
    const body = article?.querySelector(".poem")?.textContent;
    const address = article?.getAttribute("data-share-address");
    const published = article?.querySelector("time")?.getAttribute("datetime");
    if (!title || body == null || !address || !published) return null;
    return { title, body, address, published };
  }
  function initWork() {
    const work = readWork(document.querySelector("[data-work]"));
    const actions = document.querySelector("[data-reader-actions]");
    const status = document.querySelector("[data-share-status]");
    if (!work || !actions || !status) return;
    wireActions(
      actions,
      () => work,
      (message) => {
        status.textContent = message;
      },
    );
    document.querySelector(".work-colophon").hidden = false;
  }
  function initStudio(studio) {
    const controls = studio.querySelector("[data-studio-controls]");
    const picker = controls?.querySelector("select");
    const back = controls?.querySelector("[data-studio-return]");
    const status = studio.querySelector("[data-share-status]");
    const retry = controls?.querySelector("[data-studio-retry]");
    if (!controls || !picker || !back || !status || !retry) return;
    const archivePath = back.href;
    let pending;
    const show = cardStudio(studio);
    const panel = controls.querySelector("#works");
    const trigger = controls.querySelector("#picker");
    const search = controls.querySelector("#find-work");
    const choose = controls.querySelector("#choose");
    const works = Array.from(picker.options);
    let selected = "";
    function filterWorks() {
      const query = search.value.trim().toLocaleLowerCase();
      const matches = works.filter((option) =>
        option.text.toLocaleLowerCase().includes(query),
      );
      picker.replaceChildren(...matches);
      picker.value =
        matches.find((option) => option.value === selected)?.value ??
        matches[0]?.value ??
        "";
      choose.disabled = !matches.length;
      panel.querySelector("#picker-status").textContent = matches.length
        ? ""
        : "No matching works";
    }
    panel.addEventListener("beforetoggle", (event) => {
      if (event.newState === "open") {
        search.value = "";
        filterWorks();
      }
    });
    search.oninput = filterWorks;
    choose.onclick = () => {
      if (picker.value) {
        panel.hidePopover();
        commitWork();
      }
    };
    panel.onkeydown = (event) => {
      if (event.key === "Enter" && event.target !== choose) {
        event.preventDefault();
        choose.click();
      }
    };
    picker.ondblclick = () => choose.click();
    const selectWork = async () => {
      pending?.abort();
      const request = new AbortController();
      pending = request;
      show(null);
      retry.hidden = true;
      selected = picker.value;
      const path = picker.selectedOptions[0]?.dataset.workPath;
      trigger.textContent = picker.selectedOptions[0]?.text ?? "Choose a work";
      back.href = path ?? archivePath;
      back.textContent = path ? "Read ↗" : "Archive";
      if (!path) {
        status.textContent = "Choose a work to preview its card.";
        return;
      }
      status.textContent = "Loading work…";
      studio.setAttribute("aria-busy", "true");
      try {
        const response = await fetch(path, { signal: request.signal });
        if (!response.ok) throw new Error("work unavailable");
        const page = new DOMParser().parseFromString(
          await response.text(),
          "text/html",
        );
        if (request.signal.aborted) return;
        const work = readWork(page.querySelector("[data-work]"));
        if (!work) throw new Error("work unavailable");
        show(work);
      } catch {
        if (!request.signal.aborted) {
          status.textContent =
            "This work could not be loaded. Choose another work or try again.";
          retry.hidden = false;
        }
        return;
      } finally {
        if (!request.signal.aborted) studio.removeAttribute("aria-busy");
      }
    };
    retry.addEventListener("click", () => {
      trigger.focus();
      search.value = "";
      filterWorks();
      selectWork();
    });
    function commitWork() {
      const url = new URL(location.href);
      if (picker.value) url.searchParams.set("work", picker.value);
      else url.searchParams.delete("work");
      history.replaceState(history.state, "", url);
      selectWork();
    }
    controls.hidden = false;
    picker.selectedIndex = 0;
    const requested = new URLSearchParams(location.search).get("work");
    if (requested) {
      if (
        Array.from(picker.options).some((option) => option.value === requested)
      ) {
        picker.value = requested;
      } else {
        status.textContent =
          "That work is no longer available here. Choose another work.";
        return;
      }
    }
    selectWork();
  }

  // web/ts/public.ts
  initReading();
  var cover = document.querySelector("[data-activities]");
  if (cover) home(cover);
  initArchive();
  var studio = document.querySelector("[data-share-studio]");
  if (studio) initStudio(studio);
  else initWork();
})();
