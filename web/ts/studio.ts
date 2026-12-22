import { copyText, renderCard, savePNG, type ShareWork } from "./share_card";
export function fullText(work: ShareWork) {
  return (
    (work.title ? work.title + "\n\n" : "") +
    work.body +
    (work.byline ? "\n\n— " + work.byline : "")
  );
}
export function wireActions(
  actions: HTMLElement,
  currentWork: () => ShareWork | null,
  report: (message: string) => void,
  currentCard?: () => HTMLCanvasElement | undefined,
): void {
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
    button.closest<HTMLElement>("[popover]")?.hidePopover();
    let message: string;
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
          const image = new Promise<Blob>((resolve, reject) =>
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

export function cardStudio(studio: HTMLElement) {
  const preview = studio.querySelector<HTMLElement>("[data-studio-preview]")!;
  const image = preview.querySelector<HTMLElement>("[data-studio-image]")!;
  const actions = studio.querySelector<HTMLElement>("[data-reader-actions]")!;
  const status = studio.querySelector<HTMLElement>("[data-share-status]")!;
  let work: ShareWork | null = null;
  let lines: string[] = [];
  let card: HTMLCanvasElement | undefined;

  wireActions(
    actions,
    () => work,
    (message) => {
      status.textContent = message;
    },
    () => card,
  );

  const cardButtons = actions.querySelectorAll<HTMLButtonElement>(
    '[data-share-action="card"],[data-share-action="image"]',
  );
  const options = studio.querySelector<HTMLElement>(".card-options")!;
  const field = (name: string) =>
    options.querySelector<HTMLInputElement>(`[name="${name}"]:checked`)!;
  const selection = options.querySelector<HTMLElement>("#selection")!;
  const first = options.querySelector<HTMLInputElement>("#first")!,
    last = options.querySelector<HTMLInputElement>("#last")!;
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
      const body = selected.join("\n");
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
      preview.querySelector("figcaption")!.textContent =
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
  options.querySelector<HTMLButtonElement>("#whole")!.onclick = () => {
    first.value = "1";
    last.value = last.max;
    draw();
  };
  return (next: ShareWork | null) => {
    work = next;
    lines = next?.body.split("\n") ?? [];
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
