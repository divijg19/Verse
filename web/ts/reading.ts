// Store identifiers only. Resolve titles and links against the current published set.
export function get(key: string): string {
  try {
    return localStorage.getItem(`verse.reader.${key}`) ?? "";
  } catch {
    return "";
  }
}
export function put(key: string, value: string): boolean {
  try {
    localStorage.setItem(`verse.reader.${key}`, value);
    return true;
  } catch {
    return false;
  }
}
export function ids(key: string) {
  return get(key).split(",").filter(Boolean);
}

export interface Entry {
  id: string;
  path: string;
  title: string;
  excerpt: string;
  published: string;
  length: number;
}
let entriesRequest: Promise<Entry[]> | undefined;
export function collection(): Promise<Entry[]> {
  return (entriesRequest ??= loadCollection().catch((error) => {
    entriesRequest = undefined;
    throw error;
  }));
}
async function loadCollection(): Promise<Entry[]> {
  const index = new URL(document.body.dataset.index!, location.href);
  const response = await fetch(index);
  if (!response.ok) throw new Error("Collection unavailable");
  const { entries } = (await response.json()) as { entries: Entry[] };
  return entries.filter(
    (e) => e.path === new URL(`w/${encodeURIComponent(e.id)}`, index).pathname,
  );
}

function preferences() {
  const root = document.documentElement;
  document.querySelector<HTMLElement>(".reading-tools")!.hidden = false;
  const remember = document.querySelector<HTMLInputElement>("#remember")!;
  remember.checked = get("remember") !== "off";
  remember.onchange = () => {
    const stored = put("remember", remember.checked ? "on" : "off");
    if (!remember.checked)
      document.querySelector<HTMLButtonElement>("#clear-history")!.click();
    if (!stored) status.textContent = "Could not save this preference.";
  };
  const prefs = document.querySelector<HTMLElement>("#preferences")!;
  const status = prefs.querySelector("#preference-status")!;
  const radios = prefs.querySelectorAll<HTMLInputElement>("input[type=radio]");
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
  document.querySelector<HTMLButtonElement>("#clear-history")!.onclick = () => {
    const cleared = put("history", "");
    status.textContent =
      put("read", "") && cleared
        ? "Reading history cleared."
        : "Storage unavailable.";
    window.dispatchEvent(new Event("historycleared"));
  };
  document.querySelector<HTMLButtonElement>("#reset")!.onclick = () => {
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
  const focus = document.querySelector<HTMLButtonElement>("#focus");
  if (!focus) return;
  let beforeFocus = 0;
  let focusStart = 0;
  focus.onclick = () => {
    const region = document.querySelector<HTMLElement>(".reading")!;
    const top = region.scrollTop;
    const atEnd =
      top > 0 && region.scrollHeight - region.clientHeight - top < 1;
    const active = root.toggleAttribute("data-focus");
    // The taller Focus viewport can clamp scrollTop near the end of a poem.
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

function workTools(id: string) {
  const history = ids("history").filter((item) => item !== id);
  if (get("remember") !== "off") {
    const read = readIDs();
    read.add(id);
    put("read", [...read].join(","));
    put("history", [id, ...history].slice(0, 500).join(","));
  }
  saveButton(document.querySelector<HTMLButtonElement>("#save")!, () => id);
  const back = document.querySelector<HTMLAnchorElement>(
    ".public-rail--right a",
  )!;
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

  const another = document.querySelector<HTMLButtonElement>("#another");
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

export function initReading() {
  // Native popovers allow Tab to move to controls behind the open panel.
  document.addEventListener("focusin", (event) => {
    const panel = document.querySelector<HTMLElement>(":popover-open");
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
  for (const trigger of document.querySelectorAll<HTMLButtonElement>(
    "[popovertarget]",
  )) {
    const panel = document.getElementById(
      trigger.getAttribute("popovertarget")!,
    );
    panel?.addEventListener("toggle", () =>
      trigger.toggleAttribute("data-open", panel.matches(":popover-open")),
    );
  }
  preferences();
  const id = document.querySelector<HTMLElement>("[data-work]")?.dataset.id;
  if (id) workTools(id);
}

export function readIDs() {
  return new Set([...ids("history"), ...ids("read")]);
}
export function saveButton(save: HTMLButtonElement, current: () => string) {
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
