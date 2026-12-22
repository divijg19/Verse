import type { Entry } from "./reading";
import { button, el, type ActivityTools } from "./activity_tools";
import { announce } from "./status";

export function discovery(
  list: Entry[],
  today: () => number,
  { saveButton, readIDs }: Pick<ActivityTools, "saveButton" | "readIDs">,
) {
  let day = today();

  const box = document.getElementById("discovery")!;
  const key = "verse.reader.feature";
  const n = Math.ceil(list.length / 4);
  const pools: Record<string, Entry[]> = {
    any: list,
    new: list.slice(0, n),
    old: list.slice(-n),
    short: [...list].sort((a, b) => a.length - b.length).slice(0, n),
  };
  let current = list[day % list.length]!;
  try {
    const savedSelection = sessionStorage.getItem(key);
    current = list.find((e) => `${day}:${e.id}` === savedSelection) ?? current;
  } catch {
    /* The daily selection still works. */
  }
  const save = saveButton(button("keep"), () => current.id);
  const previous: Entry[] = [];
  let pool: Entry[] = [];
  let direction = "any";
  function show(entry: Entry) {
    current = entry;
    save();
    announce("wander", "");
    box.hidden = false;
    box.querySelector("h2")!.textContent = entry.title;
    box.querySelector(".passage")!.textContent = entry.excerpt;
    const date = box.querySelector("time")!;
    date.dateTime = entry.published;
    date.textContent = new Date(entry.published).toLocaleDateString("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    });
    (document.getElementById("read-selection") as HTMLAnchorElement).href =
      entry.path;
    button("previous").disabled = !previous.length;
    try {
      sessionStorage.setItem(key, `${day}:${entry.id}`);
    } catch {
      /* Keep navigation in memory. */
    }
  }
  function draw() {
    const seen = direction === "unread" ? readIDs() : null;
    if (seen) pool = pool.filter((e) => !seen.has(e.id));
    if (!pool.length) {
      const choices = seen
        ? list.filter((e) => !seen.has(e.id))
        : pools[direction]!;
      pool = choices.filter((e) => e !== current);
      if (!pool.length) {
        announce(
          "wander",
          choices.length ? "Only this work matches." : "No unread works.",
        );
        return;
      }
    }
    previous.push(current);
    if (previous.length > 30) previous.shift();
    const pick = Math.floor(Math.random() * pool.length);
    const entry = pool[pick]!;
    pool[pick] = pool[pool.length - 1]!;
    pool.pop();
    show(entry);
  }
  button("next").onclick = draw;
  button("previous").onclick = () => {
    const entry = previous.pop();
    if (entry) {
      pool = pool.filter((e) => e !== entry);
      show(entry);
    }
  };
  el("directions").onchange = (event) => {
    direction = (event.target as HTMLInputElement).value;
    pool = [];
    draw();
  };
  const resetUnread = () => {
    if (direction === "unread") pool = [];
  };
  window.addEventListener("historycleared", resetUnread);
  window.addEventListener("storage", (event) => {
    if (!event.key || (event.key === "verse.reader.read" && !event.newValue))
      resetUnread();
  });
  document.getElementById("wander-tools")!.hidden = false;
  if (list.length === 1) {
    button("previous").hidden = button("next").hidden = true;
    document.querySelector<HTMLElement>("[popovertarget=directions]")!.hidden =
      true;
  }
  show(current);
  return () => {
    if (day === today()) return;
    day = today();
    previous.length = 0;
    pool = [];
    direction = "any";
    el("directions").querySelector<HTMLInputElement>('[value="any"]')!.checked =
      true;
    show(list[day % list.length]!);
  };
}
