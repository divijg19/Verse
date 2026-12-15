(() => {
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
  function wrap(ctx, text, maxWidth) {
    const lines = [];
    for (const paragraph of text.split(`
`)) {
      if (paragraph.trim() === "") {
        lines.push("");
        continue;
      }
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const candidate = line === "" ? word : `${line} ${word}`;
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line !== "") {
          lines.push(line);
          line = "";
        }
        if (ctx.measureText(word).width <= maxWidth) {
          line = word;
          continue;
        }
        let fragment = "";
        for (const character of word) {
          if (
            ctx.measureText(fragment + character).width > maxWidth &&
            fragment
          ) {
            lines.push(fragment);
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
  function renderCard(work) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("this browser cannot draw a card");
    }
    ctx.fillStyle = "#0f0f12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const inset = 96;
    const width = canvas.width - inset * 2;
    ctx.fillStyle = "#c9a7ff";
    ctx.font = metaFont;
    ctx.fillText("VERSE", inset, inset + 6);
    ctx.fillStyle = "#f2f0ec";
    ctx.font = titleFont;
    const titleLines = wrap(ctx, work.title || "Untitled", width).slice(0, 2);
    let y = inset + 88;
    for (const line of titleLines) {
      ctx.fillText(line, inset, y);
      y += 58;
    }
    y += 18;
    ctx.fillStyle = "#cfcdc8";
    ctx.font = bodyFont;
    const bodyLines = wrap(ctx, work.body, width);
    const room = Math.max(0, Math.floor((canvas.height - inset - y - 90) / 42));
    for (const line of bodyLines.slice(0, room)) {
      ctx.fillText(line, inset, y);
      y += 42;
    }
    ctx.fillStyle = "#9a968f";
    ctx.font = metaFont;
    const footer = work.published || work.address;
    ctx.fillText(footer.slice(0, 90), inset, canvas.height - inset);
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

  // web/ts/public.ts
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
        title,
        excerpt,
        searchable: `${title?.textContent ?? ""} ${excerpt?.textContent ?? ""}`,
      };
    });
    const pageSize = 40;
    let matches = [];
    let shown = 0;
    let highlight = null;
    const showMore = () => {
      if (!highlight) return;
      const end = Math.min(matches.length, shown + pageSize);
      for (const { row, excerpt } of matches.slice(shown, end)) {
        row.setAttribute("data-match", "");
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
      shown = end;
      more.hidden = shown === matches.length;
      status.textContent = shown
        ? `${shown} of ${matches.length} ${matches.length === 1 ? "match" : "matches"} shown`
        : `Nothing matches “${input.value.trim()}”.`;
    };
    const filter = () => {
      for (const { row, excerpt } of matches.slice(0, shown)) {
        row.removeAttribute("data-match");
        if (excerpt?.firstElementChild)
          excerpt.textContent = excerpt.textContent;
      }
      const query = input.value.trim();
      shown = 0;
      list.toggleAttribute("data-filtered", Boolean(query));
      if (!query) {
        matches = [];
        highlight = null;
        more.hidden = true;
        status.textContent = "";
        return;
      }
      const literal = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const search = new RegExp(literal, "iu");
      highlight = new RegExp(literal, "giu");
      matches = rows.filter(({ searchable }) => search.test(searchable));
      showMore();
    };
    input.addEventListener("input", filter);
    more.addEventListener("click", () => {
      const firstAdded = matches[shown]?.title;
      showMore();
      firstAdded?.focus();
    });
    filter();
    field.hidden = false;
  }
  function readWork(article) {
    const title = article?.querySelector("h1")?.textContent;
    const body = article?.querySelector(".poem")?.textContent;
    const address = article?.getAttribute("data-share-address");
    const published = article?.querySelector("time")?.getAttribute("datetime");
    if (!title || body == null || !address || !published) return null;
    return { title, body, address, published };
  }
  function wireActions(actions, currentWork, report, currentCard) {
    actions.addEventListener("click", async (event) => {
      const button = event.target;
      if (!(button instanceof HTMLButtonElement)) return;
      const work = currentWork();
      if (!work) return;
      const action = button.dataset.shareAction;
      let message;
      switch (action) {
        case "text":
          message = (await copyText(`${work.title}

${work.body}`))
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
    actions.hidden = false;
  }
  function initStudio(studio) {
    const controls = studio.querySelector("[data-studio-controls]");
    const picker = controls?.querySelector("select");
    const back = controls?.querySelector("[data-studio-return]");
    const preview = studio.querySelector("[data-studio-preview]");
    const image = preview?.querySelector("[data-studio-image]");
    const actions = studio.querySelector("[data-reader-actions]");
    const status = studio.querySelector("[data-share-status]");
    const retry = controls?.querySelector("[data-studio-retry]");
    if (
      !controls ||
      !picker ||
      !back ||
      !preview ||
      !image ||
      !actions ||
      !status ||
      !retry
    )
      return;
    const archivePath = back.href;
    let pending;
    let work = null;
    let card;
    const cardButton = actions.querySelector('[data-share-action="card"]');
    wireActions(
      actions,
      () => work,
      (message) => {
        status.textContent = message;
      },
      () => card,
    );
    const selectWork = async () => {
      pending?.abort();
      const request = new AbortController();
      pending = request;
      work = null;
      card = undefined;
      image.replaceChildren();
      preview.hidden = true;
      actions.hidden = true;
      retry.hidden = true;
      const path = picker.selectedOptions[0]?.dataset.workPath;
      back.href = path ?? archivePath;
      back.textContent = path ? "Back to work" : "Back to archive";
      if (!path) {
        status.textContent = "Choose a work to preview its card.";
        return;
      }
      status.textContent = "Loading work…";
      try {
        const response = await fetch(path, { signal: request.signal });
        if (!response.ok) throw new Error("work unavailable");
        const page = new DOMParser().parseFromString(
          await response.text(),
          "text/html",
        );
        if (request.signal.aborted) return;
        work = readWork(page.querySelector("[data-work]"));
        if (!work) throw new Error("work unavailable");
      } catch {
        if (!request.signal.aborted) {
          status.textContent =
            "This work could not be loaded. Choose another work or try again.";
          retry.hidden = false;
        }
        return;
      }
      try {
        card = renderCard(work);
        card.setAttribute("role", "img");
        card.setAttribute("aria-label", `Share card preview for ${work.title}`);
        image.replaceChildren(card);
        preview.hidden = false;
        status.textContent = "";
      } catch {
        status.textContent =
          "Card preview is unavailable. You can still copy the text or link.";
      }
      if (cardButton) cardButton.disabled = !card;
      actions.hidden = false;
    };
    retry.addEventListener("click", () => {
      picker.focus();
      selectWork();
    });
    picker.addEventListener("change", () => {
      const url = new URL(location.href);
      if (picker.value) url.searchParams.set("work", picker.value);
      else url.searchParams.delete("work");
      history.replaceState(history.state, "", url);
      selectWork();
    });
    controls.hidden = false;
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
  initArchive();
  var studio = document.querySelector("[data-share-studio]");
  if (studio) initStudio(studio);
  else initWork();
})();
