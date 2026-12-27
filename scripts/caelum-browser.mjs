// Run with the same external Playwright installation as reader-browser.mjs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = process.argv[2] ?? "http://localhost:8080";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(5000);
  const errors = [];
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
  const click = (selector) => page.locator(selector).click();
  const options = ".prompt-header button";
  const prompt = () => page.textContent("#prompt");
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
    () => document.querySelector("#prompt-status").textContent === "Copied.",
  );
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text);
  await click("#prompt-editor");
  const base = "[data-editor-base]";
  const ref = ".verse-editor-card .prompt-reference";
  await page.waitForSelector(ref);
  assert.equal(await page.textContent(ref + " p"), text);
  assert.equal(await page.inputValue(base), "");
  await page.fill(base, "Existing draft");
  assert.deepEqual(
    await page.evaluate(() =>
      new FormData(document.querySelector(".verse-editor-root-frame")).getAll(
        "content",
      ),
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
  await page.locator('[hx-get="/caelum"]:visible').first().click();
  await page.waitForSelector(".composition");
  assert.equal(await page.textContent(".composition"), text);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await click(options);
    const bounds = await page.locator("#word-options").boundingBox();
    assert.ok(
      bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= width + 1 &&
        bounds.y + bounds.height <= height + 1,
    );
    await page.keyboard.press("Escape");
    await click("#again");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Caelum types, history, locks, copy, editor reference, Focus insertion, HTMX restoration and narrow viewports passed",
  );
} finally {
  await browser.close();
}
