import { button, el } from "./activity_tools";
import { bindWords, wordSets } from "./inkling";
import { exerciseDeck, historyOf, type Catalog, type Style } from "./prompts";
import { copyText } from "./share_card";
import { constellation } from "./constellation";

function session(catalog: Catalog) {
  const next = exerciseDeck(catalog);
  const histories = new Map<
    string,
    ReturnType<typeof historyOf<{ tone: string; text: string }>>
  >();
  return {
    get history() {
      let history = histories.get(this.type);
      if (!history) {
        history = historyOf<{ tone: string; text: string }>();
        histories.set(this.type, history);
      }
      return history;
    },
    reset() {
      histories.clear();
      this.type = "Concepts";
    },
    sets: wordSets(),
    type: "Concepts",
    generate(tone: string) {
      const types = Object.keys(catalog).filter((type) => type !== "Revision");
      const kind =
        this.type === "Surprise me"
          ? types[Math.floor(Math.random() * types.length)]!
          : this.type;
      this.history.add({
        tone,
        text: next(kind, tone, this.history.current?.text),
      });
    },
  };
}

function bindCaelum(state: ReturnType<typeof session>) {
  const type = el("prompt-type") as HTMLSelectElement;
  const tone = el("prompt-tone") as HTMLSelectElement;
  const again = button("again");
  const output = el("prompt");
  const status = el("prompt-status");
  const copy = button("copy-words");
  const sky = constellation(choose);
  let revision = 0;
  function changed() {
    revision++;
    status.textContent = "";
  }
  const style = el("word-style") as HTMLSelectElement;
  const words = bindWords(state.sets, again, () => {
    style.value = state.sets.style;
    tone.value = state.sets[state.sets.style].draw.tone;
    tone.disabled = again.disabled;
    changed();
  });
  style.onchange = () => words.setStyle(style.value as Style);
  const isSet = () => state.type === "Word sets";
  const text = () => (isSet() ? words.text : state.history.current?.text);
  function render() {
    const { history } = state;
    sky.sync(state.type);
    changed();
    type.value = state.type;
    output.hidden = isSet();
    el("caelum-words").hidden = el("word-choices").hidden = !isSet();
    tone.parentElement!.hidden = [
      "Surprise me",
      "Exercises",
      "Revision",
      "Constraints",
    ].includes(state.type);
    copy.hidden = !text();
    button("prompt-back").parentElement!.hidden = !text();
    if (isSet()) return words.render();
    tone.disabled = again.disabled = false;
    tone.value = history.current?.tone ?? "Any";
    output.textContent = history.current?.text ?? "Generate a prompt.";
    button("prompt-back").disabled = !history.canMove(-1);
    button("prompt-forward").disabled = !history.canMove(1);
  }
  function generate() {
    if (isSet()) return words.next(tone.value);
    state.generate(tone.value);
    render();
  }
  function move(step: number) {
    if (isSet()) return words.move(step);
    state.history.move(step);
    render();
  }
  function choose(kind: string) {
    state.type = kind;
    if (!isSet() && !state.history.current) state.generate("Any");
    render();
  }
  type.onchange = () => choose(type.value);
  tone.onchange = generate;
  // The original HTMX action remains available if enhancement fails.
  again.addEventListener(
    "click",
    (event) => {
      event.stopImmediatePropagation();
      generate();
    },
    true,
  );
  button("prompt-back").onclick = () => move(-1);
  button("prompt-forward").onclick = () => move(1);
  button("prompt-reset").onclick = () => {
    words.reset();
    state.reset();
    render();
  };
  copy.onclick = async () => {
    const token = ++revision;
    const ok = await copyText(text()!, output.parentElement!);
    if (token === revision)
      status.textContent = ok ? "Copied." : "Could not copy.";
  };
  document.querySelector<HTMLElement>(
    '[popovertarget="word-options"]',
  )!.hidden = false;
  render();
  return { text, destroy: sky.destroy };
}

function showReference(text: string) {
  const refs = document.querySelectorAll<HTMLDetailsElement>(
    "[data-editor-root] .prompt-reference",
  );
  refs.forEach((ref) => {
    const field = ref.closest("form")!.querySelector("textarea")!;
    const [copy, insert, dismiss] = ref.querySelectorAll("button");
    ref.querySelector("p")!.textContent = text;
    ref.hidden = false;
    ref.open = !ref.closest("dialog");
    copy!.onclick = async () => {
      ref.querySelector("span")!.textContent = (await copyText(text, ref))
        ? "Copied."
        : "Could not copy.";
    };
    insert!.onclick = () => {
      // Inserting at a selection must never replace existing writing.
      const pos = field.selectionEnd;
      field.setRangeText(text, pos, pos, "end");
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.focus();
    };
    dismiss!.onclick = () => {
      refs.forEach((item) => item.remove());
      field.focus();
    };
  });
}

/** Navigation survives HTMX swaps; the reference belongs only to the matching request. */
export function initCaelum() {
  let state: ReturnType<typeof session> | undefined;
  let current: ReturnType<typeof bindCaelum> | undefined;
  let mounted: HTMLElement | null = null;
  const pending = new WeakMap<XMLHttpRequest, string>();
  function mount() {
    const panel = document.querySelector<HTMLElement>("[data-exercises]");
    if (panel === mounted) return;
    mounted = panel;
    current?.destroy();
    current = undefined;
    document.getElementById("caelum-sky")?.remove();
    if (!panel) return;
    state ??= session(JSON.parse(panel.dataset.exercises!));
    current = bindCaelum(state);
  }
  mount();
  document.addEventListener("htmx:historyRestore", mount);
  document.addEventListener("htmx:beforeRequest", ({ detail }) => {
    if (detail.elt?.id !== "prompt-editor" || !detail.xhr) return;
    const text = current?.text();
    if (text) pending.set(detail.xhr, text);
  });
  document.addEventListener("htmx:afterSwap", ({ detail }) => {
    if (detail.target.id !== "screen") return;
    mount();
    const text = detail.xhr && pending.get(detail.xhr);
    if (text) showReference(text);
  });
}
