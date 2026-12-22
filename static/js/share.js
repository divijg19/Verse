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

  // web/ts/scroll_lock.ts
  function bodyScrollLockCount() {
    return Number(document.body.dataset.verseScrollLocks || "0");
  }
  function lockBodyScroll() {
    document.body.dataset.verseScrollLocks = String(bodyScrollLockCount() + 1);
    document.body.style.overflow = "hidden";
  }
  function unlockBodyScroll() {
    const next = Math.max(0, bodyScrollLockCount() - 1);
    if (next === 0) {
      delete document.body.dataset.verseScrollLocks;
      document.body.style.overflow = "";
      return;
    }
    document.body.dataset.verseScrollLocks = String(next);
  }

  // web/ts/share.ts
  var endedStates = ["expired", "revoked"];
  function isEnded(state) {
    return endedStates.includes(state);
  }
  function stateLabel(state) {
    switch (state) {
      case "unrecoverable":
        return "Active · URL not recoverable";
      case "expired":
        return "Expired";
      case "revoked":
        return "Revoked";
      case "unpublished":
        return "Unpublished";
      default:
        return "Active";
    }
  }
  function rowControls(state, kind, published = true) {
    const ended = isEnded(state);
    return {
      copy: published && state === "active",
      fresh: kind === "private" && !ended,
      rotate: kind === "public" && published && state !== "unpublished",
      revoke: !ended,
    };
  }
  var activeManager = null;
  var pending = new Set();
  var wiredPickers = new WeakSet();
  var wiredManagers = new WeakSet();
  var wiredButtons = new WeakSet();
  function mutationKey(kind, id) {
    return `${kind}:${id}`;
  }
  function picker() {
    return document.querySelector("#share-work-picker");
  }
  function statusLine() {
    return document.querySelector(".verse-share-status");
  }
  function report(message) {
    const status = statusLine();
    if (status) {
      status.textContent = message;
    }
  }
  function csrf() {
    const field = document.querySelector(
      '.verse-share-panel input[name="csrf"]',
    );
    return field?.value ?? "";
  }
  async function selectedWork(id, view, signal) {
    try {
      const response = await fetch(
        `/share/work/${encodeURIComponent(id)}?view=${view}`,
        {
          headers: { accept: "application/json" },
          signal,
        },
      );
      if (!response.ok) {
        return null;
      }
      return await response.json();
    } catch {
      return null;
    }
  }
  async function fetchSubmissions(id, before, signal) {
    try {
      const path = `/share/work/${encodeURIComponent(id)}/submissions`;
      const query = before ? `?before=${encodeURIComponent(before)}` : "";
      const response = await fetch(path + query, {
        headers: { accept: "application/json" },
        signal,
      });
      if (!response.ok) {
        return null;
      }
      return await response.json();
    } catch {
      return null;
    }
  }
  async function postForm(path, fields, revoking = false) {
    const body = new URLSearchParams();
    body.set("csrf", csrf());
    for (const [key, value] of Object.entries(fields)) {
      body.set(key, value);
    }
    try {
      const response = await fetch(path, {
        method: "POST",
        body,
        redirect: "manual",
        headers: { accept: "application/json" },
      });
      if (response.type === "opaqueredirect") return { ok: false, status: 401 };
      if (!response.ok) return { ok: false, status: response.status };
      if (
        response.headers.get("content-type")?.split(";")[0] ===
        "application/json"
      ) {
        const receipt = await response.json();
        if (revoking && receipt?.revoked === true) return { ok: true, url: "" };
        if (
          !revoking &&
          typeof receipt?.id === "string" &&
          receipt.id &&
          typeof receipt.url === "string" &&
          receipt.url
        ) {
          return { ok: true, url: receipt.url };
        }
      }
    } catch {}
    return { ok: false, status: 0 };
  }
  function linkButtons(
    id,
    copyAttr,
    revokeAttr,
    controls,
    url,
    newAttr = null,
    rotateAttr = null,
  ) {
    const group = document.createElement("div");
    group.className = "verse-share-link-buttons";
    if (controls.copy && url) {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "verse-share-link-copy";
      copy.textContent = "Copy";
      copy.setAttribute(copyAttr, id);
      copy.setAttribute("data-copy-url", url);
      group.appendChild(copy);
    }
    if (controls.fresh && newAttr) {
      const fresh = document.createElement("button");
      fresh.type = "button";
      fresh.className = "verse-share-link-copy";
      fresh.textContent = "New";
      fresh.setAttribute(newAttr, id);
      group.appendChild(fresh);
    }
    if (controls.rotate && rotateAttr) {
      const rotate = document.createElement("button");
      rotate.type = "button";
      rotate.className = "verse-share-link-copy";
      rotate.textContent = "Rotate";
      rotate.setAttribute(rotateAttr, id);
      group.appendChild(rotate);
    }
    if (controls.revoke) {
      const revoke = document.createElement("button");
      revoke.type = "button";
      revoke.className = "verse-share-link-revoke";
      revoke.textContent = "Revoke";
      revoke.setAttribute(revokeAttr, id);
      group.appendChild(revoke);
    }
    return group;
  }
  function formatTime(raw) {
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return "unknown";
    }
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }
  function formatUTC(raw) {
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return "unknown";
    }
    const month = "JanFebMarAprMayJunJulAugSepOctNovDec".slice(
      date.getUTCMonth() * 3,
      date.getUTCMonth() * 3 + 3,
    );
    const pad = (n) => String(n).padStart(2, "0");
    return `${month} ${date.getUTCDate()}, ${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
  }
  function isCurrent(manager) {
    return (
      activeManager === manager &&
      manager.dialog.open &&
      manager.dialog.isConnected &&
      picker()?.value === manager.workID
    );
  }
  function finishManager(manager) {
    if (activeManager !== manager) return;
    activeManager = null;
    manager.reads.abort();
    unlockBodyScroll();
    if (manager.opener.isConnected && !manager.opener.disabled) {
      manager.opener.focus();
    }
  }
  function closeManager(manager) {
    manager.dialog.close();
    finishManager(manager);
  }
  function renderSuggestions(manager, data) {
    const list = manager.dialog.querySelector("[data-suggestions-list]");
    const status = manager.dialog.querySelector("[data-suggestions-status]");
    if (!list || !status) {
      return;
    }
    const { submissions, total, unavailable } = data;
    list.replaceChildren();
    list.scrollTop = 0;
    if (submissions.length === 0) {
      const empty = document.createElement("p");
      empty.className = "verse-suggestions-empty";
      empty.textContent = "No suggestions for this work yet.";
      list.appendChild(empty);
      status.textContent = "";
      return;
    }
    for (const submission of submissions) {
      const bubble = document.createElement("article");
      bubble.className = "verse-suggestion-bubble";
      const meta = document.createElement("p");
      meta.className = "verse-suggestion-meta";
      meta.textContent = `${submission.guestName || "Anonymous"} · ${formatUTC(submission.createdAt)}`;
      const text = document.createElement("pre");
      text.className = "verse-suggestion-text";
      text.textContent = submission.content;
      bubble.append(meta, text);
      list.appendChild(bubble);
    }
    if (unavailable) {
      status.textContent =
        "Suggestions are temporarily unavailable; showing what could be read.";
    } else if (total > submissions.length) {
      status.textContent = `${total} suggestions · Page ${manager.pages.length + 1}`;
    } else {
      status.textContent = "";
    }
  }
  function syncSuggestionButtons(manager) {
    const { dialog, pages, nextBefore, suggestionsLoading } = manager;
    const newer = dialog.querySelector("[data-suggestions-newer]");
    const older = dialog.querySelector("[data-suggestions-older]");
    if (newer) newer.disabled = suggestionsLoading || pages.length === 0;
    if (older) older.disabled = suggestionsLoading || !nextBefore;
  }
  function showPublicView(manager, view, focus = false) {
    for (const tab of manager.dialog.querySelectorAll("[data-public-view]")) {
      const active = tab.dataset.publicView === view;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = manager.dialog.querySelector(
        `[data-public-panel="${tab.dataset.publicView}"]`,
      );
      if (panel) panel.hidden = !active;
      if (active && focus) tab.focus();
    }
    if (view === "suggestions" && !manager.suggestionsLoaded) {
      loadSuggestions(manager, []);
    }
  }
  async function loadSuggestions(manager, pages, pagingButton) {
    if (manager.suggestionsLoading) return;
    manager.suggestionsLoading = true;
    syncSuggestionButtons(manager);
    const status = manager.dialog.querySelector("[data-suggestions-status]");
    if (status) status.textContent = "Loading suggestions…";
    const data = await fetchSubmissions(
      manager.workID,
      pages[pages.length - 1] ?? "",
      manager.reads.signal,
    );
    if (!isCurrent(manager)) return;
    manager.suggestionsLoading = false;
    if (data) manager.suggestionsLoaded = true;
    if (!data || (data.unavailable && data.submissions.length === 0)) {
      if (status)
        status.textContent = "Suggestions are temporarily unavailable.";
    } else {
      manager.pages = pages;
      manager.nextBefore = data.nextBefore;
      renderSuggestions(manager, data);
    }
    syncSuggestionButtons(manager);
    if (
      pagingButton &&
      (document.activeElement === document.body ||
        document.activeElement === pagingButton ||
        document.activeElement === manager.dialog)
    ) {
      manager.dialog.querySelector("[data-suggestions-list]")?.focus();
    }
  }
  function renderLinks(list, links) {
    const ordered = [...links].sort(
      (a, b) => Number(isEnded(a.state)) - Number(isEnded(b.state)),
    );
    for (const link of ordered) {
      const row = document.createElement("div");
      row.className = isEnded(link.state)
        ? "verse-share-link-row verse-share-link-row-ended"
        : "verse-share-link-row";
      const details = document.createElement("div");
      const summary = document.createElement("p");
      const count =
        link.proposalCount > 0
          ? ` · ${link.proposalCount} submission branch${link.proposalCount === 1 ? "" : "es"}`
          : "";
      summary.textContent = `Private · ${stateLabel(link.state)}${count}`;
      const times = document.createElement("small");
      const boundary = isEnded(link.state) ? "closed" : "closes";
      times.textContent = `Created ${formatTime(link.createdAt)} · ${boundary} ${formatTime(link.expiresAt)}`;
      details.append(summary, times);
      row.append(
        details,
        linkButtons(
          link.id,
          "data-copy",
          "data-revoke",
          rowControls(link.state, "private"),
          link.url ?? "",
          "data-new",
        ),
      );
      list.appendChild(row);
    }
  }
  function renderPublicLinks(list, links, published) {
    for (const link of links) {
      const row = document.createElement("div");
      row.className = isEnded(link.state)
        ? "verse-share-link-row verse-share-link-row-ended"
        : "verse-share-link-row";
      const details = document.createElement("div");
      const summary = document.createElement("p");
      const count =
        link.submissionCount === null
          ? " · Submission count unavailable"
          : link.submissionCount > 0
            ? ` · ${link.submissionCount} submission${link.submissionCount === 1 ? "" : "s"}`
            : "";
      summary.textContent = `Public · ${stateLabel(link.state)}${count}`;
      const times = document.createElement("small");
      times.textContent = `Created ${formatTime(link.createdAt)}`;
      details.append(summary, times);
      row.append(
        details,
        linkButtons(
          link.id,
          "data-public-copy",
          "data-public-revoke",
          rowControls(link.state, "public", published),
          link.url ?? "",
          null,
          "data-public-rotate",
        ),
      );
      list.appendChild(row);
    }
  }
  function managerStatus(manager, message) {
    const status = manager.dialog.querySelector("[data-manager-status]");
    if (status) status.textContent = message;
  }
  var workLinks = new Map();
  var hydratedPicker = null;
  function stateOf(option) {
    const select = picker();
    if (select !== hydratedPicker) {
      workLinks.clear();
      hydratedPicker = select;
    }
    let state = workLinks.get(option.value);
    if (!state) {
      state = {
        private: option.dataset.privateLink === "true",
        public: option.dataset.publicLink === "true",
        published: option.dataset.published === "true",
      };
      workLinks.set(option.value, state);
    }
    return state;
  }
  function canManage(option, kind) {
    return stateOf(option)[kind];
  }
  function updateOption(id, kind, exists, published) {
    const select = picker();
    const option =
      select && Array.from(select.options).find((item) => item.value === id);
    if (!select || !option) return;
    const state = stateOf(option);
    state[kind] = exists;
    if (published !== undefined) state.published = published;
    if (select.value === id) syncActions(select);
  }
  async function refreshManager(manager, message = "") {
    const { dialog, kind, workID } = manager;
    const list = dialog.querySelector(`[data-${kind}-link-list]`);
    const create = dialog.querySelector("[data-link-create]");
    if (!list || !create) return;
    const data = await selectedWork(workID, kind, manager.reads.signal);
    if (!isCurrent(manager)) return;
    const returnFocus =
      document.activeElement === document.body ||
      list.contains(document.activeElement);
    list.replaceChildren();
    create.disabled = true;
    if (kind === "public") create.hidden = true;
    const links = kind === "private" ? data?.links : data?.publicLinks;
    if (!data || !links) {
      list.textContent = "Link information is temporarily unavailable.";
      managerStatus(manager, message);
    } else {
      updateOption(workID, kind, links.length > 0, data.isPublished);
      if (kind === "private" && data.links) {
        renderLinks(list, data.links);
        if (!links.length) list.textContent = "No private links for this work.";
        create.disabled = false;
      }
      if (kind === "public" && data.publicLinks) {
        renderPublicLinks(list, data.publicLinks, data.isPublished);
        if (!links.length) list.textContent = "No public link for this work.";
        create.hidden = links.length > 0 || !data.isPublished;
        create.disabled = create.hidden;
      }
      const publicationNote =
        kind === "public" && !data.isPublished
          ? "Publish this work to use its public submission link."
          : "";
      managerStatus(
        manager,
        [message, publicationNote].filter(Boolean).join(" "),
      );
    }
    if (returnFocus) dialog.querySelector("[data-dialog-close]")?.focus();
  }
  function openManager(kind, option, opener) {
    if (activeManager?.dialog.open) return;
    if (activeManager) finishManager(activeManager);
    const dialog = document.querySelector(`[data-link-manager="${kind}"]`);
    if (!dialog) return;
    const manager = {
      dialog,
      opener,
      kind,
      workID: option.value,
      reads: new AbortController(),
      pages: [],
      nextBefore: "",
      suggestionsLoading: false,
      suggestionsLoaded: false,
    };
    const work = dialog.querySelector("[data-manager-work]");
    if (work) work.textContent = option.text;
    const list = dialog.querySelector(`[data-${kind}-link-list]`);
    if (list) list.textContent = "Loading links…";
    const create = dialog.querySelector("[data-link-create]");
    if (create) {
      create.disabled = true;
      create.hidden = kind === "public";
    }
    dialog.querySelector("[data-suggestions-list]")?.replaceChildren();
    if (kind === "public") showPublicView(manager, "link");
    managerStatus(manager, "");
    dialog.showModal();
    activeManager = manager;
    lockBodyScroll();
    dialog.querySelector("[data-dialog-close]")?.focus();
    refreshManager(manager);
  }
  async function mutateLink(manager, button) {
    const { dialog, workID, kind } = manager;
    const key = mutationKey(kind, workID);
    if (pending.has(key)) return;
    const controls = button.dataset;
    const rotate = controls.publicRotate;
    const revoke = controls.revoke ?? controls.publicRevoke;
    const create =
      controls.linkCreate !== undefined || controls.new !== undefined;
    if (!rotate && !revoke && !create) return;
    const base = kind === "private" ? "/share/link" : "/share/public-link";
    const path = rotate
      ? `${base}/rotate`
      : revoke
        ? `${base}/revoke`
        : kind === "private"
          ? `${base}/new`
          : base;
    const link = rotate ?? revoke;
    const rowButtons = dialog.querySelectorAll(
      "[data-link-create]:enabled, [data-private-link-list] button, [data-public-link-list] button",
    );
    pending.add(key);
    for (const rowButton of rowButtons) rowButton.disabled = true;
    managerStatus(manager, "Updating link…");
    try {
      const response = await postForm(
        path,
        link ? { id: workID, link } : { id: workID },
        Boolean(revoke),
      );
      if (response.ok) updateOption(workID, kind, true);
      if (!isCurrent(manager)) return;
      if (!response.ok) {
        const error =
          response.status === 401
            ? "Your session has expired. Sign in again to manage links."
            : response.status === 0
              ? "Could not confirm the update. Check the link list before trying again."
              : rotate
                ? "Could not rotate the link."
                : revoke
                  ? "Could not revoke the link."
                  : "Could not create the link.";
        await refreshManager(manager, error);
        return;
      }
      const copied = !revoke && (await copyText(response.url, dialog));
      if (!isCurrent(manager)) return;
      const outcome = revoke
        ? "Link revoked."
        : rotate
          ? "Link rotated. The previous URL no longer works."
          : "Link created.";
      const clipboard = revoke
        ? ""
        : copied
          ? " URL copied."
          : " Use Copy to try again.";
      await refreshManager(manager, outcome + clipboard);
    } finally {
      pending.delete(key);
    }
  }
  function wireManager(dialog) {
    if (wiredManagers.has(dialog)) return;
    wiredManagers.add(dialog);
    dialog.addEventListener("close", () => {
      const manager = activeManager;
      if (manager?.dialog === dialog && !dialog.open) finishManager(manager);
    });
    dialog.addEventListener("keydown", (event) => {
      const manager = activeManager;
      const tab =
        event.target instanceof Element
          ? event.target.closest("[data-public-view]")
          : null;
      if (
        manager?.dialog !== dialog ||
        !tab ||
        !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
      ) {
        return;
      }
      event.preventDefault();
      const tabs = [...dialog.querySelectorAll("[data-public-view]")];
      const index = tabs.indexOf(tab);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? tabs.length - 1
            : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
              tabs.length;
      showPublicView(manager, tabs[next].dataset.publicView, true);
    });
    dialog.addEventListener("click", async (event) => {
      const manager = activeManager;
      if (manager?.dialog !== dialog || !isCurrent(manager)) return;
      const target = event.target;
      if (target === dialog) {
        closeManager(manager);
      } else if (target instanceof HTMLButtonElement) {
        if (target.dataset.dialogClose !== undefined) {
          closeManager(manager);
        } else if (target.dataset.publicView) {
          showPublicView(manager, target.dataset.publicView, true);
        } else if (
          target.dataset.suggestionsOlder !== undefined &&
          manager.nextBefore
        ) {
          await loadSuggestions(
            manager,
            [...manager.pages, manager.nextBefore],
            target,
          );
        } else if (
          target.dataset.suggestionsNewer !== undefined &&
          manager.pages.length
        ) {
          await loadSuggestions(manager, manager.pages.slice(0, -1), target);
        } else if (target.dataset.copyUrl) {
          const ok = await copyText(target.dataset.copyUrl, dialog);
          if (isCurrent(manager))
            managerStatus(
              manager,
              ok ? "Link copied." : "Could not copy the link.",
            );
        } else {
          await mutateLink(manager, target);
        }
      }
    });
  }
  function syncActions(select) {
    const option = select.selectedOptions[0];
    const published = option ? stateOf(option).published : false;
    const configured =
      select.closest(".verse-share-panel")?.dataset.publicAddressConfigured ===
      "true";
    for (const button of document.querySelectorAll(
      "button[data-share-action]",
    )) {
      const action = button.dataset.shareAction;
      button.disabled = !select.value;
      if (action === "link") button.disabled ||= !published || !configured;
      if (action !== "private" && action !== "public") continue;
      const manage = Boolean(
        select.value && option && canManage(option, action),
      );
      const label = button.querySelector("p");
      if (label)
        label.textContent =
          action === "private"
            ? manage
              ? "Manage Private Links"
              : "Copy Private Link"
            : manage
              ? "Manage Public Link"
              : "Copy Public Link";
      if (manage) button.setAttribute("aria-haspopup", "dialog");
      else button.removeAttribute("aria-haspopup");
      if (action === "public") button.disabled ||= !manage && !published;
    }
    const copyMenu = document.querySelector("[data-copy-menu]");
    if (copyMenu) {
      copyMenu
        .querySelector("summary")
        ?.setAttribute("aria-disabled", String(!select.value));
      if (!select.value) copyMenu.open = false;
    }
    for (const button of document.querySelectorAll("[data-card-open]")) {
      button.disabled = !select.value;
    }
    const hint = document.querySelector(".verse-share-link-hint");
    if (hint) {
      hint.hidden = !select.value || (published && configured);
      hint.textContent = published
        ? "Set PUBLIC_BASE_URL to copy the reader-page link."
        : "Publish this work before sharing its reader page or creating a public submission link.";
    }
  }
  async function firstLink(kind, select, id, button) {
    const key = mutationKey(kind, id);
    if (pending.has(key)) return;
    const stillCurrent = () => select.isConnected && select.value === id;
    pending.add(key);
    button.setAttribute("aria-busy", "true");
    report("Getting link…");
    try {
      const path = kind === "private" ? "/share/link" : "/share/public-link";
      const response = await postForm(path, { id });
      if (response.ok) {
        updateOption(id, kind, true);
        const ok = stillCurrent() && (await copyText(response.url));
        if (stillCurrent())
          report(
            ok
              ? "Link copied."
              : `Link is ready. Use ${kind === "private" ? "Manage Private Links" : "Manage Public Link"} to copy it.`,
          );
        return;
      }
      if (response.status === 409 && stillCurrent()) {
        const data = await selectedWork(id, kind);
        const links = kind === "private" ? data?.links : data?.publicLinks;
        if (data && links)
          updateOption(id, kind, links.length > 0, data.isPublished);
        if (stillCurrent() && links?.length) {
          report(
            "A link already exists. Open its manager to see the available actions.",
          );
          return;
        }
      }
      if (stillCurrent())
        report(
          response.status === 401
            ? "Your session has expired. Sign in again to get a link."
            : `Could not confirm a ${kind} link.`,
        );
    } finally {
      pending.delete(key);
      button.removeAttribute("aria-busy");
    }
  }
  var copySequence = 0;
  var textFormats = {
    plain: ({ title, body }) =>
      [title, body].filter(Boolean).join(`

`),
    poem: ({ body }) => body,
    markdown: ({ title, body }) =>
      `# ${title}

${body}`.trim(),
    linked: ({ title, body, address }) =>
      [
        [title, body].filter(Boolean).join(`

`),
        address,
      ].filter(Boolean).join(`

`),
  };
  async function withSelected(select, id, action) {
    const sequence = ++copySequence;
    const latest = () =>
      sequence === copySequence && select.isConnected && select.value === id;
    const data = await selectedWork(id, "copy");
    if (!latest()) return;
    if (!data) {
      report("The work could not be loaded.");
      return;
    }
    await action(data, latest);
  }
  async function copyTextFormat(format, select, id) {
    await withSelected(select, id, async (data, latest) => {
      const make = textFormats[format];
      if (!make) return;
      const ok = await copyText(make(data));
      if (latest())
        report(
          ok ? "Text copied." : "Could not copy to this browser's clipboard.",
        );
    });
  }
  async function copyAddress(select, id) {
    await withSelected(select, id, async (data, latest) => {
      if (!data.address) {
        report(
          data.isPublished
            ? "Set PUBLIC_BASE_URL to the reader origin to copy the reader-page link."
            : "Publish this work first.",
        );
        return;
      }
      const ok = await copyText(data.address);
      if (latest())
        report(
          ok
            ? "Address copied."
            : "Could not copy to this browser's clipboard.",
        );
    });
  }
  var cardState = { work: null, canvas: null };
  var wiredCardDialogs = new WeakSet();
  var cardLockHeld = false;
  function drawCard(dialog) {
    const work = cardState.work;
    if (!work) return;
    const control = (name) => dialog.querySelector(`[data-card-${name}]`);
    const preview = dialog.querySelector("[data-card-preview]");
    const save = dialog.querySelector("[data-card-save]");
    const status = dialog.querySelector("[data-card-status]");
    try {
      const canvas = renderCard(work, {
        height: +control("shape").value,
        paper: control("paper").value,
        center: control("align").value === "center",
        sans: control("type").value === "sans",
        excerpt: false,
      });
      cardState.canvas = canvas;
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        `Card preview for ${work.title || "untitled work"}`,
      );
      const old = preview.querySelector("canvas");
      if (old) old.replaceWith(canvas);
      else preview.prepend(canvas);
      preview.hidden = false;
      preview.querySelector("figcaption").textContent =
        `${canvas.width} × ${canvas.height} PNG`;
      save.disabled = false;
      status.textContent = "";
    } catch {
      cardState.canvas = null;
      preview.hidden = true;
      save.disabled = true;
      status.textContent = "This browser cannot draw the card.";
    }
  }
  function wireCardDialog(dialog) {
    if (wiredCardDialogs.has(dialog)) return;
    wiredCardDialogs.add(dialog);
    for (const select of dialog.querySelectorAll(
      "[data-card-shape], [data-card-paper], [data-card-type], [data-card-align]",
    )) {
      select.onchange = () => drawCard(dialog);
    }
    dialog.querySelector("[data-card-save]").onclick = async () => {
      if (!cardState.work || !cardState.canvas) return;
      const ok = await savePNG(cardState.work, cardState.canvas);
      dialog.querySelector("[data-card-status]").textContent = ok
        ? "Card saved."
        : "This browser could not save the card.";
    };
    dialog.querySelector("[data-card-save]").onclick = async () => {
      if (!cardState.work || !cardState.canvas) return;
      const ok = await savePNG(cardState.work, cardState.canvas);
      dialog.querySelector("[data-card-status]").textContent = ok
        ? "Card saved."
        : "This browser could not save the card.";
    };
    for (const close of dialog.querySelectorAll("[data-dialog-close]")) {
      close.onclick = () => dialog.close();
    }
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      cardState.work = null;
      cardState.canvas = null;
      if (cardLockHeld) {
        cardLockHeld = false;
        unlockBodyScroll();
      }
    });
  }
  async function openCard(dialog, select, id) {
    if (dialog.open) return;
    const data = await selectedWork(id, "copy");
    if (dialog.open || !select.isConnected || select.value !== id) return;
    if (!data) {
      report("The work could not be loaded.");
      return;
    }
    cardState.work = {
      title: data.title,
      body: data.body,
      address: data.address,
      published: data.published,
    };
    cardState.canvas = null;
    const work = dialog.querySelector("[data-manager-work]");
    if (work) work.textContent = data.title;
    dialog.querySelector("[data-card-preview]").hidden = true;
    dialog.querySelector("[data-card-save]").disabled = true;
    dialog.querySelector("[data-card-status]").textContent = "";
    dialog.showModal();
    lockBodyScroll();
    cardLockHeld = true;
    drawCard(dialog);
  }
  function init() {
    if (activeManager && !activeManager.dialog.isConnected)
      finishManager(activeManager);
    for (const dialog of document.querySelectorAll("[data-link-manager]")) {
      if (dialog.open && activeManager?.dialog !== dialog) dialog.close();
      wireManager(dialog);
    }
    for (const dialog of document.querySelectorAll("[data-card-export]")) {
      if (dialog.open && !cardState.work) dialog.close();
      wireCardDialog(dialog);
    }
    const select = picker();
    if (select && !wiredPickers.has(select)) {
      wiredPickers.add(select);
      select.addEventListener("change", () => {
        if (activeManager) closeManager(activeManager);
        document.querySelector("[data-card-export]")?.close();
        syncActions(select);
        report("");
      });
    }
    if (select) syncActions(select);
    for (const button of document.querySelectorAll(
      "button[data-share-action]",
    )) {
      if (wiredButtons.has(button)) continue;
      wiredButtons.add(button);
      button.addEventListener("click", () => {
        const live = picker();
        const action = button.dataset.shareAction;
        const option = live?.selectedOptions[0];
        if (!live || !option?.value || !action) return;
        if (action === "private" || action === "public") {
          if (pending.has(mutationKey(action, option.value))) return;
          if (canManage(option, action)) openManager(action, option, button);
          else firstLink(action, live, option.value, button);
        } else if (action === "link") {
          copyAddress(live, option.value);
        }
      });
    }
    for (const button of document.querySelectorAll("[data-card-open]")) {
      if (wiredButtons.has(button)) continue;
      wiredButtons.add(button);
      button.addEventListener("click", () => {
        const dialog = document.querySelector("[data-card-export]");
        const live = picker();
        const option = live?.selectedOptions[0];
        if (dialog && live && option?.value)
          openCard(dialog, live, option.value);
      });
    }
    for (const menu of document.querySelectorAll("[data-copy-menu]")) {
      if (menu.dataset.wired === "true") continue;
      menu.dataset.wired = "true";
      for (const button of menu.querySelectorAll("[data-copy-format]")) {
        button.addEventListener("click", () => {
          const live = picker();
          const option = live?.selectedOptions[0];
          const format = button.dataset.copyFormat;
          menu.open = false;
          menu.querySelector("summary")?.focus();
          if (live && option?.value && format)
            copyTextFormat(format, live, option.value);
        });
      }
    }
  }
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Node)) return;
    for (const menu of document.querySelectorAll("[data-copy-menu][open]")) {
      if (!menu.contains(event.target)) menu.open = false;
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const menu of document.querySelectorAll("[data-copy-menu][open]")) {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
  document.addEventListener("DOMContentLoaded", init);
  document.body.addEventListener("htmx:afterSwap", init);
  document.body.addEventListener("htmx:historyRestore", init);
})();
