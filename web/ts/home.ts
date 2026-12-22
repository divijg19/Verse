import { collection, readIDs, saveButton, type Entry } from "./reading";
import { copyText } from "./share_card";
import { cardStudio, fullText } from "./studio";
import { announce, enterActivity, statusFor } from "./status";

function today() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
const words = [
  ["garden", "river", "window", "morning", "city", "orchard"],
  ["keeps", "remembers", "borrows", "holds", "shelters", "carries"],
  ["rain", "light", "summer", "sea", "silence", "night"],
];

export function home(cover: HTMLElement) {
  const get = (id: string) => document.getElementById(id)!;
  const modes = cover.querySelectorAll<HTMLInputElement>("[name=mode]");
  const saved = document.querySelector<HTMLElement>("[data-saved]");
  const homeNav = document.querySelector<HTMLElement>("[data-home-nav]")!;
  const back = get("return-home");
  homeNav.hidden = !saved;
  let index: Promise<Entry[]> | undefined;
  function entries() {
    return (index ??= collection().catch((error) => {
      index = undefined;
      throw error;
    }));
  }
  const moduleFailed = new Error("Activities unavailable");
  let activities:
    Promise<ReturnType<typeof import("./activities").init>> | undefined;
  function load() {
    return (activities ??= import(cover.dataset.activities!)
      .then((m: typeof import("./activities")) =>
        m.init({ cardStudio, copyText, fullText, saveButton, readIDs }),
      )
      .catch(() => {
        throw moduleFailed;
      }));
  }

  let request = 0;
  const welcome = get("welcome");
  back.onclick = () => {
    const active = cover.querySelector<HTMLInputElement>("[name=mode]:checked");
    if (!get("draft-card").hidden) get("back-to-draft").click();
    if (get("write").hasAttribute("data-expanded"))
      get("writing-focus").click();
    void open("welcome");
    active?.focus();
  };

  async function open(name: string, verse?: string) {
    const token = ++request;

    enterActivity(name);
    for (const input of modes) {
      input.checked = input.value === name;
      get(input.value).hidden = true;
    }
    welcome.hidden = name !== "welcome";
    back.hidden = !welcome.hidden;
    if (saved) saved.hidden = welcome.hidden;
    homeNav.hidden = !saved && back.hidden;
    if (!welcome.hidden) return;
    const loading = window.setTimeout(() => {
      if (token === request) announce(name, "Loading…");
    }, 180);
    try {
      const stage = get(name);
      switch (stage.dataset.activity) {
        case "words":
          stage.hidden = false;
          return;
        case "write":
        case "wander":
        case "games": {
          const [tools, list] = await Promise.all([
            load(),
            stage.dataset.activity === "write"
              ? Promise.resolve([])
              : entries(),
          ]);
          if (token !== request) return;
          announce(name, "");
          stage.hidden = false;
          if (stage.dataset.activity === "write") tools.write(verse);
          else if (stage.dataset.activity === "games")
            tools.wordplay(list, today);
          else if (list.length) tools.wander(list, today);
          else announce(name, "Nothing published yet.");
          return;
        }
        default:
          announce(name, "Unsupported activity.");
      }
    } catch (error) {
      if (token === request) {
        get(name).hidden = true;
        announce(name, "Unavailable right now. ");
        const retry = document.createElement("button");
        // Browsers may cache a rejected dynamic import for this document.
        const reload = error === moduleFailed;
        retry.textContent = reload ? "Reload page" : "Retry";
        retry.onclick = () =>
          reload ? location.reload() : void open(name, verse);
        statusFor(name)?.append(retry);
      }
    } finally {
      clearTimeout(loading);
    }
  }
  for (const input of modes) input.onchange = () => void open(input.value);
  const buttons = [
    ...cover.querySelectorAll<HTMLButtonElement>(".composition button"),
  ];
  buttons.forEach((button, i) => {
    const label = document.createElement("label");
    const lock = document.createElement("input");
    lock.type = "checkbox";
    const caption = document.createTextNode("");
    label.append(lock, caption);
    get("locks").append(label);
    const pool = words[i]!;
    button.disabled = false;
    function update() {
      button.title = "Change word";
      caption.data = "Lock " + button.textContent;
    }
    button.onclick = () => {
      const choices = pool.filter((w) => w !== button.textContent);
      button.textContent = choices[Math.floor(Math.random() * choices.length)]!;
      update();
    };
    update();
    lock.onchange = () => {
      button.disabled = lock.checked;
      (get("again") as HTMLButtonElement).disabled = buttons.every(
        (b) => b.disabled,
      );
    };
  });
  get("again").onclick = () => buttons.forEach((b) => b.click());
  const text = () =>
    `The ${buttons[0]!.textContent} ${buttons[1]!.textContent}\na little of the ${buttons[2]!.textContent}.`;
  const close = () => get("word-options").hidePopover();
  get("copy-words").onclick = async () => {
    close();
    const copied = await copyText(text());
    announce("inkling", copied ? "Copied." : "Could not copy.");
  };
  get("send-words").onclick = () => {
    close();
    void open("write", text());
  };
  get("word-tools").hidden = false;
  cover.querySelector<HTMLElement>(".modes")!.hidden = false;
}
