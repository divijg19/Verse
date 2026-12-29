import assert from "node:assert/strict";
import { launch } from "./browser";
const root = process.argv[2] ?? "http://localhost:8080";
const browser = await launch(root);
try {
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(root + "/caelum");
  if (new URL(page.url()).pathname === "/login") {
    assert.ok(process.env.VERSE_AUTHORIZATION);
    await page.fill("input[type=password]", process.env.VERSE_AUTHORIZATION);
    await Promise.all([
      page.waitForURL((url) => url.pathname !== "/login"),
      page.click("button[type=submit]"),
    ]);
    await page.goto(root + "/caelum");
  }
  const click = (selector: string) => page.locator(selector).click();
  const options = ".prompt-header [popovertarget]";
  const prompt = () => page.textContent("#prompt");
  const star = (kind: string) => `.prompt-star[data-kind="${kind}"]`;
  const sky = "#caelum-sky";
  const modal = "#prompt-dialog:modal";
  await page.waitForSelector(sky);
  const initialSize = page.viewportSize()!;
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>("#caelum-sky")!;
    return c.width > 1800 && c.width * c.height <= 2400000;
  });
  await page.setViewportSize(initialSize);
  assert.equal(await page.locator(".prompt-star").count(), 9);
  const paths = () =>
    page
      .locator("#star-lines path")
      .evaluateAll((lines) => lines.map((line) => line.getAttribute("d")));
  await page.evaluate(() => {
    const target = document.querySelector("#screen");
    document.dispatchEvent(
      new CustomEvent("htmx:afterSwap", { detail: { target } }),
    );
  });
  const originalLines = await paths();
  assert.equal(originalLines.length, 11);
  const coords = () =>
    page.evaluate(() => {
      const box = document
        .querySelector("#prompt-sky")!
        .getBoundingClientRect();
      return [...document.querySelectorAll(".prompt-star")].map((star) => {
        const b = star.getBoundingClientRect();
        return {
          x: b.left + b.width / 2 - box.left - box.width / 2,
          y: b.top + b.height / 2 - box.top - box.height / 2,
        };
      });
    });
  const overhead = await coords();
  await page.hover(star("Openings"));
  const aligned =
    "#prompt-sky:not([data-moving]) .prompt-star[aria-pressed=true]";
  await page.waitForSelector(aligned);
  assert.equal(await page.textContent(aligned + " .star-tag"), "Openings");
  const rotated = await coords();
  assert.ok((await paths()).every((d, i) => d && d !== originalLines[i]));
  assert.ok(Math.hypot(rotated[2]!.x, rotated[2]!.y) < 1);
  assert.ok(
    rotated.every(
      (p, i) => Math.hypot(p.x - overhead[i]!.x, p.y - overhead[i]!.y) > 5,
    ),
  );
  await click(star("Openings"));
  await page.waitForSelector(modal);
  assert.equal(await page.textContent("#prompt-heading"), "Openings");
  await click("#close-prompt");
  await page.mouse.click(2, 2);
  await page.waitForSelector("#prompt-sky:not([data-moving],[data-selected])");
  await page.hover(star("Concepts"));
  await page.waitForSelector(aligned);
  await click(star("Concepts"));
  await page.waitForSelector(modal);
  assert.equal(await page.textContent("#prompt-heading"), "Concepts");
  const original = await prompt();
  await click("#close-prompt");
  await page.locator(star("Concepts")).focus();
  await page.keyboard.press("ArrowRight");
  assert.notEqual(
    await page.evaluate(() =>
      document.activeElement?.getAttribute("data-kind"),
    ),
    "Concepts",
  );
  await page.keyboard.press("Enter");
  await page.waitForSelector(modal);
  await click(options);
  await page.selectOption("#prompt-type", "Revision");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForSelector(`${star("Revision")}:focus[aria-pressed=true]`);
  await page.locator(star("Concepts")).press("Enter");
  assert.equal(await prompt(), original);
  await page.mouse.click(1, 1);
  assert.ok(await page.isHidden("#prompt-dialog"));
  await click("#sky-view");
  assert.equal(await page.locator(sky).count(), 0);
  assert.equal(await prompt(), original);
  await click("#sky-view");
  await page.waitForSelector(aligned);
  assert.equal(await page.textContent(aligned + " .star-tag"), "Concepts");
  await click("#sky-view");
  await page.reload();
  await page.waitForSelector("#simple-prompts #again");
  await click("#sky-view");
  await page.waitForSelector(sky);
  await page
    .context()
    .setGeolocation({ latitude: 12.3456, longitude: -24.6789 });
  await page
    .context()
    .grantPermissions(["geolocation", "clipboard-read", "clipboard-write"]);
  await click("#sky-location");
  await click("#locate-sky");
  await page.waitForFunction(
    () => document.querySelector<HTMLInputElement>("#sky-lat")?.value === "12",
  );
  assert.equal(await page.inputValue("#sky-lon"), "-25");
  await page.fill("#sky-lat", "91");
  await click("#apply-sky");
  assert.ok(
    await page
      .locator("#sky-lat")
      .evaluate((e) => e instanceof HTMLInputElement && !e.validity.valid),
  );
  await page.fill("#sky-lat", "-52.2");
  await click("#apply-sky");
  assert.equal(await page.inputValue("#sky-lat"), "-52");
  await page.context().clearPermissions();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await click("#locate-sky");
  await page.waitForFunction(() =>
    document
      .querySelector("#location-status")
      ?.textContent.includes("unavailable"),
  );
  assert.equal(await page.inputValue("#sky-lat"), "-52");
  await click("#sky-settings [data-default]");
  await click("#close-settings");
  await page.locator(star("Concepts")).press("Enter");
  await click("#again");
  const initial = await prompt();
  assert.notEqual(initial, "Generate a prompt.");
  await click("#again");
  assert.notEqual(await prompt(), initial);
  await click("#prompt-back");
  assert.equal(await prompt(), initial);
  await click("#prompt-forward");
  await click(options);
  for (const type of [
    "Openings",
    "Questions",
    "Observations",
    "Exercises",
    "Revision",
    "Constraints",
    "Surprise me",
    "Concepts",
  ]) {
    const old = await prompt();
    await page.selectOption("#prompt-type", type);
    assert.ok(await prompt());
    assert.notEqual(await prompt(), old);
    if (await page.isVisible("#prompt-tone"))
      await page.selectOption("#prompt-tone", "Quiet");
  }
  await page.selectOption("#prompt-type", "Word sets");
  await page.selectOption("#word-style", "Fragments");
  await click("#locks .word-row:first-child label");
  const first = await page.textContent(".composition button:first-child");
  await page.keyboard.press("Escape");
  await click("#again");
  assert.equal(
    await page.textContent(".composition button:first-child"),
    first,
  );
  const text = await page.textContent(".composition");
  await click("#copy-words");
  await page.waitForFunction(
    () => document.querySelector("#prompt-status")?.textContent === "Copied.",
  );
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text);
  await click("#prompt-editor");
  const base = "[data-editor-base]";
  const ref = ".verse-editor-card .prompt-reference";
  await page.waitForSelector(ref);
  assert.equal(await page.locator(sky).count(), 0);
  assert.equal(await page.textContent(ref + " p"), text);
  assert.equal(await page.inputValue(base), "");
  await page.fill(base, "Existing draft");
  assert.deepEqual(
    await page.evaluate(() =>
      new FormData(
        document.querySelector<HTMLFormElement>(".verse-editor-root-frame")!,
      ).getAll("content"),
    ),
    ["Existing draft"],
  );
  await click("[data-editor-overlay-open]");
  await click("dialog .prompt-reference summary");
  await click("dialog .prompt-reference button:text('Insert at cursor')");
  assert.equal(await page.inputValue(base), "Existing draft" + text);
  await click("dialog .prompt-reference button:text('Dismiss')");
  assert.equal(await page.locator(".prompt-reference").count(), 0);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.body.dataset.verseScrollLocks);
  // An HTMX history snapshot clones nodes and a fresh swap can execute the
  // editor script again. Both must preserve exactly one lock per open dialog.
  await page.evaluate(async () => {
    const src = document.querySelector<HTMLScriptElement>(
      'script[src*="/static/js/editor.js"]',
    )!.src;
    const dialog = document.querySelector("[data-editor-overlay]")!;
    dialog.replaceWith(dialog.cloneNode(true));
    for (let n = 0; n < 3; n++) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = () => resolve();
        script.onerror = () => reject(Error("Editor bundle reload failed"));
        document.body.append(script);
      });
    }
  });
  await click("[data-editor-overlay-open]");
  assert.equal(
    await page.evaluate(() => document.body.dataset.verseScrollLocks),
    "1",
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.body.dataset.verseScrollLocks);
  assert.equal(await page.inputValue(base), "Existing draft" + text);
  await page.locator('[hx-get="/caelum"]:visible').first().click();
  await page.waitForSelector(sky);
  assert.equal((await paths()).length, 11);
  assert.equal(await page.locator(sky).count(), 1);
  await page.locator(star("Word sets")).press("Enter");
  await page.waitForSelector(".composition");
  assert.equal(await page.textContent(".composition"), text);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    await click(options);
    const bounds = await page.locator("#word-options").boundingBox();
    assert.ok(
      bounds &&
        bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= width + 1 &&
        bounds.y + bounds.height <= height + 1,
    );
    await page.keyboard.press("Escape");
    await click("#again");
  }
  await page.keyboard.press("Escape");
  const mobile = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
    reducedMotion: "reduce",
    storageState: await page.context().storageState(),
  });
  const touch = await mobile.newPage();
  touch.setDefaultTimeout(5000);
  touch.on("pageerror", (error) => errors.push(error));
  await touch.goto(root + "/caelum");
  await touch.waitForSelector(sky);
  await touch.tap("#sky-expand");
  await touch.waitForSelector("#viewport:fullscreen");
  assert.ok(await touch.isHidden("#mobile-nav"));
  await touch.tap("#sky-expand");
  for (const kind of await touch
    .locator(".prompt-star")
    .evaluateAll((stars) => stars.map((star) => star.dataset.kind!))) {
    await touch.tap(star(kind));
    assert.ok(await touch.isHidden("#prompt-dialog"));
    assert.equal(await touch.textContent(aligned + " .star-tag"), kind);
    await touch.tap(star(kind));
    assert.equal(await touch.textContent("#prompt-heading"), kind);
    await touch.tap("#close-prompt");
    await touch.tap("#sky-reset");
  }
  await mobile.close();
  assert.deepEqual(errors, []);
  console.log(
    "Caelum sky, location, simple view, keyboard, touch, history, locks, copy, editor reference, Focus insertion and HTMX restoration passed",
  );
} finally {
  await browser.close();
}
