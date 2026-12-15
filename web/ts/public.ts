import { copyText, renderCard, savePNG, type ShareWork } from "./share_card";

function initArchive(): void {
  const field = document.querySelector<HTMLElement>("[data-archive-search]");
  const input = field?.querySelector<HTMLInputElement>("input");
  const status = field?.querySelector<HTMLElement>('[role="status"]');
  const list = document.querySelector<HTMLOListElement>("#archive-results");
  const more = document.querySelector<HTMLButtonElement>(".archive-more");
  if (!field || !input || !status || !list || !more) return;

  const rows = Array.from(list.querySelectorAll(".archive-entry"), (row) => {
    const title = row.querySelector<HTMLAnchorElement>(".work-title");
    const excerpt = row.querySelector(".work-excerpt");
    return {
      row,
      title,
      excerpt,
      searchable: `${title?.textContent ?? ""} ${excerpt?.textContent ?? ""}`,
    };
  });
  const pageSize = 40;
  let matches: typeof rows = [];
  let shown = 0;
  let highlight: RegExp | null = null;

  const showMore = (): void => {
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

  const filter = (): void => {
    for (const { row, excerpt } of matches.slice(0, shown)) {
      row.removeAttribute("data-match");
      if (excerpt?.firstElementChild) excerpt.textContent = excerpt.textContent;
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
    // Match the original text so case matching cannot move the highlight's offsets.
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

function readWork(article: Element | null): ShareWork | null {
  const title = article?.querySelector("h1")?.textContent;
  const body = article?.querySelector(".poem")?.textContent;
  const address = article?.getAttribute("data-share-address");
  const published = article?.querySelector("time")?.getAttribute("datetime");
  if (!title || body == null || !address || !published) return null;
  return { title, body, address, published };
}

function wireActions(
  actions: HTMLElement,
  currentWork: () => ShareWork | null,
  report: (message: string) => void,
  currentCard?: () => HTMLCanvasElement | undefined,
): void {
  actions.addEventListener("click", async (event) => {
    const button = event.target;
    if (!(button instanceof HTMLButtonElement)) return;
    const work = currentWork();
    if (!work) return;
    const action = button.dataset.shareAction;
    let message: string;
    switch (action) {
      case "text":
        message = (await copyText(`${work.title}\n\n${work.body}`))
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
  actions.hidden = false;
}

function initStudio(studio: HTMLElement): void {
  const controls = studio.querySelector<HTMLElement>("[data-studio-controls]");
  const picker = controls?.querySelector<HTMLSelectElement>("select");
  const back = controls?.querySelector<HTMLAnchorElement>(
    "[data-studio-return]",
  );
  const preview = studio.querySelector<HTMLElement>("[data-studio-preview]");
  const image = preview?.querySelector<HTMLElement>("[data-studio-image]");
  const actions = studio.querySelector<HTMLElement>("[data-reader-actions]");
  const status = studio.querySelector<HTMLElement>("[data-share-status]");
  const retry = controls?.querySelector<HTMLButtonElement>(
    "[data-studio-retry]",
  );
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
  let pending: AbortController | undefined;
  let work: ShareWork | null = null;
  let card: HTMLCanvasElement | undefined;
  const cardButton = actions.querySelector<HTMLButtonElement>(
    '[data-share-action="card"]',
  );

  wireActions(
    actions,
    () => work,
    (message) => {
      status.textContent = message;
    },
    () => card,
  );

  const selectWork = async (): Promise<void> => {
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
    void selectWork();
  });
  picker.addEventListener("change", () => {
    const url = new URL(location.href);
    if (picker.value) url.searchParams.set("work", picker.value);
    else url.searchParams.delete("work");
    history.replaceState(history.state, "", url);
    void selectWork();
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
  void selectWork();
}

initArchive();
const studio = document.querySelector<HTMLElement>("[data-share-studio]");
if (studio) initStudio(studio);
else initWork();
