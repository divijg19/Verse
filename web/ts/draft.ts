import { button, el, field, type ActivityTools } from "./activity_tools";
import type { ShareWork } from "./share_card";
import { announce } from "./status";

export function writing({ cardStudio, fullText, copyText }: ActivityTools) {
  const title = field("draft-title"),
    body = el("draft-body") as HTMLTextAreaElement,
    byline = field("byline"),
    persist = field("persist");
  const key = "verse.reader.draft";
  const note = el("storage-note");
  const draft = (): ShareWork => ({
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
  let lastStored: string | null = null;
  function warn(message: string) {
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
  function write(target: Storage) {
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
      // A second tab can clear or replace a kept draft while this one is open.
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
  for (const storage of ["sessionStorage", "localStorage"] as const) {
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
  // At high zoom the stage can be shorter than the title, editor and controls together.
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
      // Never give up the recovery copy until its replacement is readable.
      const raw = write(target);
      try {
        if (target.getItem(key) !== raw) throw Error();
        if (keeping) sessionStorage.removeItem(key);
        else if (localStorage.getItem(key) === lastStored)
          localStorage.removeItem(key);
      } catch (error) {
        // A stale session copy would otherwise hide future device edits on reload.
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
    const report = (message: string) => {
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
  return (verse?: string) => {
    if (verse) {
      if (!card.hidden) back.click();
      if (body.value && !confirm("Append these lines to your draft?")) return;
      body.value += (body.value ? "\n\n" : "") + verse;
      save();
      body.focus();
    }
    if (unavailable) announce("write", note.textContent);
  };
}
