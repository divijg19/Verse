import { composition, type Style } from "./prompts";
import { button, el } from "./activity_tools";

export function wordSets() {
  return {
    style: "Words" as Style,
    Words: composition("Words"),
    Fragments: composition("Fragments"),
  };
}

/** Both surfaces render the same three slots and lock controls. */
export function bindWords(
  sets: ReturnType<typeof wordSets>,
  again: HTMLButtonElement,
  changed: () => void,
) {
  const line = document.querySelector<HTMLElement>(".composition")!;
  const slots = [...line.querySelectorAll("button")];
  const current = () => sets[sets.style];
  const rows = [...el("locks").querySelectorAll(".word-row")].map((row, i) => {
    const label = row.querySelector("label")!;
    const lock = label.querySelector("input")!;
    const input = row.querySelector<HTMLInputElement>("[type=text]")!;
    const [edit, save, cancel] = row.querySelectorAll("button");
    function editing(on: boolean) {
      label.hidden = edit!.hidden = on;
      input.hidden = save!.hidden = cancel!.hidden = !on;
      input.setCustomValidity("");
      input.value = on ? current().draw.slots[i]!.text : "";
      if (on) {
        input.focus();
        input.select();
      }
    }
    edit!.onclick = () => {
      render();
      editing(true);
    };
    cancel!.onclick = () => {
      editing(false);
      edit!.focus();
    };
    save!.onclick = () => {
      input.setCustomValidity(current().edit(i, input.value));
      if (!input.reportValidity()) return;
      render();
      edit!.focus();
    };
    input.oninput = () => input.setCustomValidity("");
    input.onkeydown = (event) => {
      if (event.isComposing) return;
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        (event.key === "Escape" ? cancel : save)!.click();
      }
    };
    lock.onchange = () => {
      current().lock(i, lock.checked);
      render();
    };
    slots[i]!.onclick = () => {
      current().redraw(i);
      render();
    };
    return () => {
      editing(false);
      const { text, locked } = current().draw.slots[i]!;
      label.querySelector("span")!.textContent = label.querySelector("svg")
        ? text
        : `Lock ${text}`;
      lock.setAttribute("aria-label", `Lock ${text}`);
      lock.checked = locked;
      input.setAttribute("aria-label", `Replacement for ${text}`);
      edit!.setAttribute("aria-label", `Edit ${text}`);
      const slot = slots[i]!;
      slot.disabled = locked;
      slot.setAttribute(
        "aria-label",
        locked ? `${text}, locked` : `Change ${text}`,
      );
      if (slot.textContent !== text) slot.textContent = text;
    };
  });
  function render() {
    const { history, draw } = current();
    const fragments = sets.style === "Fragments";
    line.classList.toggle("fragments", fragments);
    const separator = fragments ? "\n" : " · ";
    for (const node of line.childNodes)
      if (node.nodeType === Node.TEXT_NODE && node.textContent !== separator)
        node.textContent = separator;
    el("inkling-hint").textContent = fragments
      ? "Three ideas to write from."
      : "Three words to write from.";
    rows.forEach((sync) => sync());
    again.disabled = draw.slots.every((s) => s.locked);
    button("prompt-back").disabled = !history.canMove(-1);
    button("prompt-forward").disabled = !history.canMove(1);
    changed();
  }
  return {
    setStyle(style: Style) {
      sets.style = style;
      render();
    },
    render,
    get text() {
      return current().text;
    },
    next(tone?: string) {
      current().redraw(undefined, tone);
      render();
    },
    move(step: number) {
      current().history.move(step);
      render();
    },
    reset() {
      Object.assign(sets, wordSets());
      render();
    },
  };
}

export function inkling(
  copy: (text: string) => Promise<boolean>,
  send: (text: string) => void,
  announce: (message: string) => void,
) {
  let revision = 0;
  const again = button("again");
  const sets = wordSets();
  const tone = document.querySelector<HTMLButtonElement>(
    '[popovertarget="word-tone"]',
  )!;
  const style = document.querySelector<HTMLButtonElement>(
    '[popovertarget="word-style"]',
  )!;
  const lock = document.querySelector<HTMLButtonElement>(
    '[popovertarget="word-locks"]',
  )!;
  const choices = document.querySelectorAll<HTMLInputElement>(
    "#word-tools input[type=radio]",
  );
  const words = bindWords(sets, again, () => {
    const draw = sets[sets.style].draw;
    for (const choice of choices)
      choice.checked =
        choice.value === (choice.name === "tone" ? draw.tone : sets.style);
    tone.disabled = again.disabled;
    tone.classList.toggle("chosen", draw.tone !== "Any");
    style.classList.toggle("chosen", sets.style !== "Words");
    const count = draw.slots.filter((s) => s.locked).length;
    lock.textContent = count ? `Lock · ${count}` : "Lock";
    lock.classList.toggle("chosen", count > 0);
    revision++;
    announce("");
  });
  again.onclick = () => words.next();
  for (const choice of choices) {
    choice.onchange = () => {
      if (choice.name === "tone") words.next(choice.value);
      else words.setStyle(choice.value as Style);
    };
    choice.onclick = (event) => {
      if (event.detail) choice.closest<HTMLElement>("[popover]")!.hidePopover();
    };
    choice.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        choice.click();
        choice.closest<HTMLElement>("[popover]")!.hidePopover();
      }
    };
  }
  const close = () => el("word-options").hidePopover();
  button("prompt-back").onclick = () => {
    words.move(-1);
    close();
  };
  button("prompt-forward").onclick = () => {
    words.move(1);
    close();
  };
  button("prompt-reset").onclick = () => {
    words.reset();
    close();
  };
  button("copy-words").onclick = async () => {
    el("word-options").hidePopover();
    const token = ++revision;
    const copied = await copy(words.text);
    if (revision === token) announce(copied ? "Copied." : "Could not copy.");
  };
  button("send-words").onclick = () => {
    el("word-options").hidePopover();
    send(words.text);
  };
  words.render();
  el("word-tools").hidden = false;
}
