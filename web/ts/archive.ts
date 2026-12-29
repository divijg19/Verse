import { ids, readIDs } from "./reading";
import { calendar } from "./calendar";

export function initArchive(): void {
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

  const filter = (): void => {
    results.scrollTop = 0;
    for (const { excerpt } of matches.slice(0, shown)) {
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
    }
    // Keep the full static list for no-script readers. Once enhanced, only
    // attach the requested pages, even when clearing the last filter.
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
