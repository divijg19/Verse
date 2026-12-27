import { expect, test } from "bun:test";
import catalog from "../internal/prompts/exercises.json";
import words from "../internal/prompts/words.json";
import fragments from "../internal/prompts/fragments.json";
import {
  composition,
  exerciseDeck,
  historyOf,
  type Catalog,
} from "../web/ts/prompts";

const tones = [
  "Quiet",
  "Tender",
  "Bright",
  "Playful",
  "Strange",
  "Uneasy",
  "Melancholic",
];

test("the catalog has distinct entries and enough choices for every offered tone", () => {
  for (const source of [words, fragments, catalog] as Catalog[]) {
    const seen = new Set<string>();
    for (const [type, groups] of Object.entries(source)) {
      if (source === catalog) {
        expect(Object.keys(groups)).toEqual(
          ["Revision", "Exercises", "Constraints"].includes(type)
            ? ["Any"]
            : tones,
        );
      } else {
        expect(tones).toContain(type);
      }
      for (const group of Object.values(groups)) {
        expect(group.length).toBeGreaterThanOrEqual(5);
        for (const text of group) {
          expect(text.trim()).toBe(text);
          expect(text.length).toBeGreaterThan(0);
          expect(text.length).toBeLessThanOrEqual(
            source === words ? 32 : source === fragments ? 80 : 150,
          );
          if (source === words) expect(text).not.toMatch(/\s/);
          const key = text.normalize().toLowerCase();
          expect(seen.has(key)).toBe(false);
          seen.add(key);
        }
      }
    }
  }
});

test("filtered decks exhaust before repeating and avoid repetition across refills", () => {
  const next = exerciseDeck(
    { Concepts: { Quiet: ["a", "b"], Bright: ["c"] } },
    () => 0,
  );
  expect(next("Concepts", "Quiet")).toBe("a");
  expect(next("Concepts", "Quiet")).toBe("b");
  expect(next("Concepts", "Quiet", "a")).toBe("b");
  expect(next("Concepts", "Bright", "c")).toBe("c");
});

for (const style of ["Words", "Fragments"] as const)
  test(`${style} respect locks, tones, custom entries and exact history`, () => {
    const set = composition(style, () => 0);
    const source: Catalog = style === "Words" ? words : fragments;
    const before = set.draw.slots.slice();
    set.redraw(1);
    expect(set.draw.slots[1]).not.toEqual(before[1]);
    expect(set.draw.slots[0]).toEqual(before[0]);
    expect(set.draw.slots[2]).toEqual(before[2]);
    expect(set.edit(0, " ")).toBeTruthy();
    expect(set.edit(0, "🍃".repeat(81))).toBeTruthy();
    expect(set.edit(0, before[2]!.text.toUpperCase())).toBeTruthy();
    expect(set.edit(0, "夜")).toBe("");
    for (const tone of tones) {
      const old = set.draw.slots;
      set.redraw(undefined, tone);
      const values = set.draw.slots.map((s) => s.text);
      expect(values[0]).toBe("夜");
      expect(new Set(values).size).toBe(3);
      for (const value of values.slice(1)) {
        expect(Object.values(source[tone]!).flat()).toContain(value);
        expect(old.map((s) => s.text)).not.toContain(value);
      }
      expect(set.text).toBe(values.join(style === "Words" ? " · " : "\n"));
    }
    set.lock(1, true);
    set.lock(2, true);
    const text = set.text;
    set.redraw();
    expect(set.text).toBe(text);
    set.history.move(-1);
    expect(set.text).not.toBe(text);
    set.history.move(1);
    expect(set.text).toBe(text);
    expect(set.draw.slots.every((s) => s.locked)).toBe(true);
  });

test("new draws branch from the current entry and history stays bounded", () => {
  const history = historyOf<number>();
  for (let i = 0; i < 50; i++) history.add(i);
  history.move(-1);
  history.add(75);
  expect(history.canMove(1)).toBe(false);
  expect(history.current).toBe(75);
  history.move(-31);
  expect(history.current).toBe(18);
  expect(history.canMove(-1)).toBe(false);
});
