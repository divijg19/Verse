export function calendar(
  dates: string[],
  select: (date: string) => void,
  restored = "",
) {
  const panel = document.querySelector<HTMLElement>("#calendar")!;
  const toggle = document.querySelector<HTMLButtonElement>("#toggle-calendar")!;
  let selected = restored;
  const apply = (value: string) => {
    selected = value;
    toggle.textContent = value || "Calendar";
    toggle.setAttribute("aria-pressed", String(Boolean(value)));
    select(value);
    panel.hidePopover();
  };
  const months = [...new Set(dates.map((date) => date.slice(0, 7)))];
  const counts = new Map<string, number>();
  for (const date of dates) counts.set(date, (counts.get(date) ?? 0) + 1);
  const month = document.createElement("select");
  month.setAttribute("aria-label", "Publication month");
  for (const key of months)
    month.add(
      new Option(
        new Date(`${key}-01T12:00:00Z`).toLocaleString("en", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }),
        key,
      ),
    );
  const grid = document.createElement("div");
  const clear = document.createElement("button");
  clear.textContent = "All dates";
  panel.append(month, clear, grid);
  function render() {
    grid.replaceChildren();
    for (const name of ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]) {
      const day = document.createElement("span");
      day.textContent = name;
      grid.append(day);
    }
    const date = new Date(`${month.value}-01T00:00:00Z`);
    for (let i = 0; i < date.getUTCDay(); i++)
      grid.append(document.createElement("span"));
    while (date.toISOString().startsWith(month.value)) {
      const key = date.toISOString().slice(0, 10);
      const count = counts.get(key);
      const day = document.createElement(count ? "button" : "span");
      day.textContent = String(date.getUTCDate());
      if (count) {
        day.setAttribute(
          "aria-label",
          `${key}, ${count} ${count === 1 ? "work" : "works"}`,
        );
        day.setAttribute("aria-pressed", String(key === selected));
        day.onclick = () => {
          reset();
          day.setAttribute("aria-pressed", "true");
          apply(key);
        };
      }
      grid.append(day);
      date.setUTCDate(date.getUTCDate() + 1);
    }
  }
  function reset() {
    grid
      .querySelector("[aria-pressed=true]")
      ?.setAttribute("aria-pressed", "false");
  }
  if (restored && counts.has(restored)) {
    toggle.textContent = restored;
    toggle.setAttribute("aria-pressed", "true");
    month.value = restored.slice(0, 7);
  }
  render();
  clear.onclick = () => {
    reset();
    apply("");
  };
  month.onchange = render;
}
