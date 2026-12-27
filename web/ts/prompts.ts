import words from "../../internal/prompts/words.json";
import fragments from "../../internal/prompts/fragments.json";

export type Groups = Record<string, string[]>;
export type Catalog = Record<string, Groups>;
export type Style = "Words" | "Fragments";
type Slot = { text: string; kind: string; locked: boolean };
type Draw = { slots: Slot[]; tone: string };

/** Keep a bounded history; generating from an earlier draw replaces the forward branch. */
export function historyOf<T>() {
  const items: T[] = [];
  let index = -1;
  return {
    get current(): T | undefined {
      return items[index];
    },
    canMove(step: number) {
      return !!items[index + step];
    },
    move(step: number) {
      if (this.canMove(step)) index += step;
    },
    add(value: T) {
      items.splice(++index, items.length, value);
      if (items.length > 32) {
        items.shift();
        index--;
      }
    },
    clear() {
      items.length = 0;
      index = -1;
    },
  };
}

function pick<T>(values: T[], random: () => number) {
  return values[Math.floor(random() * values.length)]!;
}

export function exerciseDeck(catalog: Catalog, random = Math.random) {
  const decks = new Map<string, string[]>();
  return (type: string, tone: string, previous?: string) => {
    const groups = catalog[type]!;
    const key = `${type}:${tone}`;
    let deck = decks.get(key);
    if (!deck?.length) {
      deck = tone === "Any" ? Object.values(groups).flat() : [...groups[tone]!];
      decks.set(key, deck);
    }
    const choices = deck.filter((text) => text !== previous);
    const next = pick(choices.length ? choices : deck, random);
    deck.splice(deck.indexOf(next), 1);
    return next;
  };
}

const key = (text: string) => text.normalize().toLowerCase();
export function composition(style: Style, random = Math.random) {
  const source: Catalog = style === "Words" ? words : fragments;
  const pool = Object.entries(source).flatMap(([tone, groups]) =>
    Object.entries(groups).flatMap(([kind, texts]) =>
      texts.map((text) => ({ tone, kind, text })),
    ),
  );
  const history = historyOf<Draw>();

  function redraw(index?: number, tone = history.current?.tone ?? "Any") {
    const old = history.current?.slots ?? [];
    const slots = old.slice();
    const changing = (i: number) =>
      !old[i]?.locked && (index === undefined || i === index);
    if (![0, 1, 2].some(changing)) return;
    const kinds = new Set(
      old.filter((_, i) => !changing(i)).map((s) => s.kind),
    );
    const used = new Set(old.map((s) => key(s.text)));
    for (let i = 0; i < 3; i++) {
      if (!changing(i)) continue;
      const choices = pool.filter(
        (s) => (tone === "Any" || tone === s.tone) && !used.has(key(s.text)),
      );
      const varied = choices.filter((s) => !kinds.has(s.kind));
      const { text, kind } = pick(varied.length ? varied : choices, random);
      slots[i] = { text, kind, locked: false };
      used.add(key(text));
      kinds.add(kind);
    }
    history.add({ slots, tone });
  }
  redraw();
  return {
    history,
    redraw,
    get draw() {
      return history.current!;
    },
    get text() {
      return this.draw.slots
        .map((s) => s.text)
        .join(style === "Words" ? " · " : "\n");
    },
    lock(index: number, locked: boolean) {
      const slots = this.draw.slots;
      slots[index] = { ...slots[index]!, locked };
    },
    edit(index: number, input: string) {
      const text = input.trim();
      if (!text) return "Enter some text.";
      if (style === "Words" && /\s/u.test(text))
        return "Use Fragments for more than one word.";
      if (Array.from(text).length > (style === "Words" ? 32 : 80))
        return "Please shorten this entry.";
      if (
        this.draw.slots.some((s, i) => i !== index && key(s.text) === key(text))
      )
        return "Already in this set.";
      const slots = this.draw.slots.slice();
      slots[index] = { text, kind: "custom", locked: true };
      history.add({ ...this.draw, slots });
      return "";
    },
  };
}
