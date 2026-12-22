import type { ShareWork } from "./share_card";
import { wireActions, cardStudio } from "./studio";

export function readWork(article: Element | null): ShareWork | null {
  const title = article?.querySelector("h1")?.textContent;
  const body = article?.querySelector(".poem")?.textContent;
  const address = article?.getAttribute("data-share-address");
  const published = article?.querySelector("time")?.getAttribute("datetime");
  if (!title || body == null || !address || !published) return null;
  return { title, body, address, published };
}

export function initWork(): void {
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

export function initStudio(studio: HTMLElement): void {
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
