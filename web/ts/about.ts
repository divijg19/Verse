export function introduction(cover: HTMLElement) {
  const dialog = cover.querySelector<HTMLDialogElement>("#about")!;
  const trigger = cover.querySelector<HTMLButtonElement>(".opening")!;
  const tabs = [...dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const pages = dialog.querySelector<HTMLElement>(".about-pages")!;
  function select(index: number) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute("aria-selected", String(selected));
      document.getElementById(tab.getAttribute("aria-controls")!)!.hidden =
        !selected;
    });
    pages.scrollTop = 0;
    tabs[index]!.focus();
  }
  tabs.forEach((tab, i) => {
    const page = document.getElementById(tab.getAttribute("aria-controls")!)!;
    page.setAttribute("role", "tabpanel");
    page.setAttribute("aria-labelledby", tab.id);
    page.tabIndex = 0;
    tab.onclick = () => select(i);
    tab.onkeydown = (event) => {
      let next = i;
      switch (event.key) {
        case "ArrowLeft":
          next--;
          break;
        case "ArrowRight":
          next++;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = tabs.length - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      select((next + tabs.length) % tabs.length);
    };
  });
  tabs[0]!.parentElement!.hidden = false;
  dialog.removeAttribute("popover");
  trigger.removeAttribute("popovertarget");
  trigger.onclick = () => {
    dialog.showModal();
    select(0);
  };
  for (const close of dialog.querySelectorAll<HTMLButtonElement>(
    "[popovertargetaction=hide]",
  )) {
    close.removeAttribute("popovertarget");
    close.onclick = () => dialog.close();
  }
  dialog.onclick = (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  };
  const activities = dialog.querySelector<HTMLElement>(
    "[data-try-activities]",
  )!;
  activities.hidden = false;
  for (const button of activities.querySelectorAll("button")) {
    button.onclick = () => {
      dialog.close();
      const mode = cover.querySelector<HTMLInputElement>(
        `[name=mode][value="${button.value}"]`,
      )!;
      mode.click();
      mode.focus();
    };
  }
  const portfolios =
    dialog.querySelector<HTMLButtonElement>("[data-portfolios]");
  if (portfolios) {
    portfolios.hidden = false;
    portfolios.onclick = () => {
      dialog.close();
      const brand = document.querySelector<HTMLButtonElement>(".brand-pill")!;
      brand.focus();
      brand.click();
    };
  }
}
