import type { Entry } from "./reading";
import { button, el } from "./activity_tools";

export function games(list: Entry[], today: () => number) {
  let day = today();
  const challenge = el("challenge"),
    puzzle = el("puzzle"),
    answer = el("answer"),
    link = el("original") as HTMLAnchorElement;
  const check = button("check"),
    hint = button("hint"),
    daily = button("daily"),
    next = button("new-game");
  let missing = false,
    index = 0;
  const tokens = (line: string) => [
    ...line.matchAll(/\p{L}[\p{L}\p{M}’'-]*/gu),
  ];
  const sources = list.map((entry) => ({
    entry,
    lines: entry.excerpt
      .replace(/(?:\.\.\.|…)$/u, "…")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.endsWith("…")),
  }));
  const fragments = sources.filter(
    (s) => new Set(s.lines.slice(0, 6)).size >= 3,
  );
  const blanks = sources.filter((s) =>
    s.lines.some((line) => tokens(line).length >= 3),
  );
  function start(isDaily: boolean) {
    day = today();
    const pool = missing ? blanks : fragments;
    puzzle.replaceChildren();
    answer.textContent = "";
    link.hidden = true;
    check.hidden = missing || !pool.length;
    hint.hidden = next.hidden = daily.hidden = !pool.length;
    if (!pool.length) {
      challenge.textContent = "No suitable excerpts yet.";
      return;
    }
    index = isDaily
      ? day % pool.length
      : (index + 1 + Math.floor(Math.random() * (pool.length - 1))) %
        pool.length;
    next.hidden = pool.length === 1;
    const { entry, lines } = pool[index]!;
    link.href = entry.path;
    const finish = (message: string) => {
      answer.textContent = message;
      link.hidden = false;
      hint.hidden = check.hidden = true;
      for (const b of puzzle.querySelectorAll("button")) b.disabled = true;
      link.focus();
    };
    if (missing) {
      const line = lines.find((l) => tokens(l).length >= 3)!;
      const candidates = tokens(line).slice(1);
      const word = candidates.sort((a, b) => b[0].length - a[0].length)[0]!;
      const correct = word[0];
      challenge.textContent =
        line.slice(0, word.index) +
        "____" +
        line.slice(word.index! + correct.length);
      const alternatives = [
        "silence",
        "garden",
        "morning",
        "shadow",
        "window",
        "river",
        "light",
      ].filter((w) => w !== correct.toLowerCase());
      const offset = index % alternatives.length;
      const choices = [
        alternatives[offset]!,
        alternatives[(offset + 2) % alternatives.length]!,
      ];
      choices.splice((index + day) % 3, 0, correct);
      for (const choice of choices) {
        const b = document.createElement("button");
        b.textContent = choice;
        b.onclick = () => {
          challenge.textContent = line;
          finish(
            choice === correct
              ? "Exactly."
              : `The original word was “${correct}”.`,
          );
        };
        puzzle.append(b);
      }
      hint.onclick = () => {
        answer.textContent = `Starts with ${correct.match(/^\P{M}\p{M}*/u)?.[0]}.`;
      };
      return;
    }
    const original = lines.slice(0, 6);
    const order = [...original];
    // A repeatable shuffle for the daily puzzle, a fresh order for free play.
    let seed = day + index;
    for (let i = order.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(
        (isDaily ? seed / 2 ** 32 : Math.random()) * (i + 1),
      );
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    if (order.every((line, i) => line === original[i]))
      order.push(order.shift()!);
    challenge.textContent =
      "Select two lines to swap them into the original order.";
    let selected = -1;
    for (let i = 0; i < order.length; i++) {
      const b = document.createElement("button");
      b.textContent = order[i]!;
      b.setAttribute("aria-pressed", "false");
      b.draggable = true;
      b.ondragstart = (event) => {
        event.dataTransfer?.setData("text/plain", b.textContent!);
        if (selected !== -1 && selected !== i)
          (puzzle.children[selected] as HTMLButtonElement).click();
        if (selected !== i) b.click();
      };
      b.ondragover = (event) => event.preventDefault();
      b.ondragend = () => {
        if (selected === i) b.click();
      };
      b.ondrop = (event) => {
        event.preventDefault();
        if (selected !== -1) b.click();
      };
      b.onclick = () => {
        if (selected < 0) {
          selected = i;
          b.setAttribute("aria-pressed", "true");
          return;
        }
        const first = puzzle.children[selected]!;
        first.setAttribute("aria-pressed", "false");
        [order[selected], order[i]] = [order[i]!, order[selected]!];
        first.textContent = order[selected]!;
        b.textContent = order[i]!;
        selected = -1;
        answer.textContent = "";
      };
      puzzle.append(b);
    }
    hint.onclick = () => {
      const i = order.findIndex((s, i) => s !== original[i]);
      answer.textContent =
        i < 0 ? "All lines are in place." : `Line ${i + 1}: ${original[i]}`;
    };
    check.onclick = () => {
      if (order.every((s, i) => s === original[i]))
        finish(`In the original order · ${entry.title}`);
      else
        answer.textContent =
          "A different arrangement. Try again or take a hint.";
    };
  }
  for (const input of document.querySelectorAll<HTMLInputElement>(
    "[name=game]",
  ))
    input.onchange = () => {
      missing = input.value === "missing";
      start(true);
    };
  daily.onclick = () => start(true);
  next.onclick = () => start(false);
  start(true);
  return () => {
    if (day !== today()) start(true);
  };
}
