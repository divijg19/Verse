import { initReading, ids, readIDs } from "./reading";
import { calendar } from "./calendar";
import type { ShareWork } from "./share_card";
import { wireActions, cardStudio } from "./studio";
import { home } from "./home";

function initArchive(): void {
  const field = document.querySelector<HTMLElement>("[data-archive-search]");
  const input = field?.querySelector<HTMLInputElement>("input");
  const status = field?.querySelector<HTMLElement>('[role="status"]');
  const list = document.querySelector<HTMLOListElement>("#archive-results");
  const more = document.querySelector<HTMLButtonElement>(".archive-more");
  if (!field || !input || !status || !list || !more) return;

  const rows = Array.from(
    list.querySelectorAll<HTMLElement>(".archive-entry"),
    (row) => {
      const title = row.querySelector<HTMLAnchorElement>(".work-title");
      const excerpt = row.querySelector(".work-excerpt");
      return {
        row,
        id: row.dataset.id!,
        length: Number(row.dataset.length),
        date: row.querySelector("time")!.dateTime,
        title,
        excerpt,
        searchable: `${title?.textContent ?? ""} ${excerpt?.textContent ?? ""}`,
      };
    },
  );
  const order = document.querySelector<HTMLSelectElement>("#order")!;
  const shelf = document.querySelector<HTMLSelectElement>("#shelf")!;
  const privacy = document.querySelector<HTMLElement>(".privacy")!;
  const results = document.querySelector<HTMLElement>(".results")!;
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
  // Keep searches out of shared URLs while restoring filters on a history traversal.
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
  let matches: typeof rows = [];
  let ordered = rows;
  let ordering = "recent";
  let shown = 0;
  let highlight: RegExp | null = null;

  const showMore = (): void => {
    const end = Math.min(matches.length, shown + pageSize);
    for (const { row, excerpt } of matches.slice(shown, end)) {
      row.setAttribute("data-match", "");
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
    shown = end;
    more.hidden = shown === matches.length;
    status.textContent = shown
      ? `${shown} of ${matches.length} ${matches.length === 1 ? "match" : "matches"} shown`
      : input.value.trim()
        ? `Nothing matches “${input.value.trim()}”.`
        : "No works here yet.";
  };

  const filter = (): void => {
    results.scrollTop = 0;
    for (const { row, excerpt } of matches.slice(0, shown)) {
      row.removeAttribute("data-match");
      if (excerpt?.firstElementChild) excerpt.textContent = excerpt.textContent;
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
      list.replaceChildren(...ordered.map((item) => item.row));
    }
    if (!filtered) {
      matches = [];
      more.hidden = true;
      status.textContent = "";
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

function readWork(article: Element | null): ShareWork | null {
  const title = article?.querySelector("h1")?.textContent;
  const body = article?.querySelector(".poem")?.textContent;
  const address = article?.getAttribute("data-share-address");
  const published = article?.querySelector("time")?.getAttribute("datetime");
  if (!title || body == null || !address || !published) return null;
  return { title, body, address, published };
}

function initWork(): void {
  const work = readWork(document.querySelector("[data-work]"));
  const actions = document.querySelector<HTMLElement>("[data-reader-actions]");
  const status = document.querySelector<HTMLElement>("[data-share-status]");
  if (!work || !actions || !status) return;
  wireActions(
    actions,
    () => work,
    (message) => {
      status.textContent = message;
    },
  );
  document.querySelector<HTMLElement>(".work-colophon")!.hidden = false;
}

function initStudio(studio: HTMLElement): void {
  const controls = studio.querySelector<HTMLElement>("[data-studio-controls]");
  const picker = controls?.querySelector<HTMLSelectElement>("select");
  const back = controls?.querySelector<HTMLAnchorElement>(
    "[data-studio-return]",
  );
  const status = studio.querySelector<HTMLElement>("[data-share-status]");
  const retry = controls?.querySelector<HTMLButtonElement>(
    "[data-studio-retry]",
  );
  if (!controls || !picker || !back || !status || !retry) return;

  const archivePath = back.href;
  let pending: AbortController | undefined;
  const show = cardStudio(studio);
  const panel = controls.querySelector<HTMLElement>("#works")!;
  const trigger = controls.querySelector<HTMLButtonElement>("#picker")!;
  const search = controls.querySelector<HTMLInputElement>("#find-work")!;
  const choose = controls.querySelector<HTMLButtonElement>("#choose")!;
  const works = Array.from(picker.options);
  let selected = "";
  function filterWorks() {
    const query = search.value.trim().toLocaleLowerCase();
    const matches = works.filter((option) =>
      option.text.toLocaleLowerCase().includes(query),
    );
    picker!.replaceChildren(...matches);
    picker!.value =
      matches.find((option) => option.value === selected)?.value ??
      matches[0]?.value ??
      "";
    choose.disabled = !matches.length;
    panel.querySelector("#picker-status")!.textContent = matches.length
      ? ""
      : "No matching works";
  }
  panel.addEventListener("beforetoggle", (event) => {
    if ((event as ToggleEvent).newState === "open") {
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
  const selectWork = async (): Promise<void> => {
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
    void selectWork();
  });
  function commitWork() {
    const url = new URL(location.href);
    if (picker!.value) url.searchParams.set("work", picker!.value);
    else url.searchParams.delete("work");
    history.replaceState(history.state, "", url);
    void selectWork();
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
  void selectWork();
}

initReading();
const cover = document.querySelector<HTMLElement>("[data-activities]");
if (cover) home(cover);
initArchive();
const studio = document.querySelector<HTMLElement>("[data-share-studio]");
if (studio) initStudio(studio);
else initWork();
