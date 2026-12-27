import assert from "node:assert/strict";
import { launch } from "./browser";

const root = process.argv[2] ?? "http://localhost:4000";
const browser = await launch(root);
try {
  const errors: Error[] = [];
  for (const [width, height] of [
    [1280, 800],
    [320, 568],
    [844, 390],
  ] as const) {
    const touch = width < 1000;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      reducedMotion: touch ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (error) => errors.push(error));
    const requests: string[] = [];
    page.on("request", (req) => requests.push(req.url()));
    const select = async (selector: string) =>
      touch ? page.tap(selector) : page.click(selector);
    await page.goto(root);
    assert.ok(!requests.some((url) => url.includes("/assets/cosmos.")));
    await select(".cosmos-link");
    await page.waitForURL(root + "/cosmos");
    assert.equal(await page.textContent("h1"), "The Universe");
    await page.waitForSelector("#explore");
    assert.ok(
      !requests
        .slice(requests.indexOf(root + "/cosmos"))
        .some((url) => /assets\/(public|activities)\./.test(url)),
    );
    if (!touch) await select("#motion");
    assert.equal(
      await page.getAttribute("#motion", "aria-label"),
      "Resume motion",
    );
    await select("#help");
    await page.keyboard.press("Escape");
    await select("#explore");
    await page.waitForSelector(".target[style]");
    const before = await page.locator(".target").first().getAttribute("style");
    assert.ok(before);
    async function checkReset() {
      await page.waitForFunction(
        (data) =>
          document.querySelector(".target")!.getAttribute("style") !== data,
        before,
      );
      await select('[aria-label="Reset view"]');
      await page.waitForFunction(
        (data) =>
          document.querySelector(".target")!.getAttribute("style") === data,
        before,
      );
    }
    await page.keyboard.press("ArrowLeft");
    await checkReset();
    await select('[aria-label="Zoom in"]');
    await checkReset();
    if (!touch) {
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.down();
      await page.mouse.move(width / 2 + 80, height / 2 + 45);
      await page.mouse.up();
      await checkReset();
    }
    const worlds = new Set<string>();
    for (let i = 1; i <= 3; i++) {
      const target = `.target:nth-child(${i})`;
      if (touch) await select(target);
      else await page.locator(target).press("Enter");
      for (let j = 1; j <= 3; j++) {
        await select(`.target:nth-child(${j})`);
        await page.waitForSelector("#detail");
        worlds.add(await page.innerText("h1"));
        assert.match((await page.getAttribute("#poem", "href"))!, /\/w\//);
        const blocked = await page.evaluate(() =>
          [...document.querySelectorAll("footer button,footer a,#poem")]
            .filter((el) => {
              const b = el.getBoundingClientRect();
              return !el.contains(
                document.elementFromPoint(
                  b.x + b.width / 2,
                  b.y + b.height / 2,
                ),
              );
            })
            .map((el) => el.outerHTML),
        );
        assert.deepEqual(blocked, []);
        await page.keyboard.press("Escape");
        assert.equal(await page.locator(".target:focus").count(), 1);
      }
      await select("#back");
    }
    assert.equal(worlds.size, 9);
    await select("#back");
    await select(".home");
    await page.waitForSelector(".cosmos-link");
    await page.goBack();
    await page.waitForSelector("#explore");
    await page.close();
    console.log(
      `Cosmos ${width}×${height}: isolated assets, orbit, reset, three systems, nine worlds, Home and Back passed`,
    );
  }
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(root + "/cosmos");
  assert.ok(await plain.locator(".home").isVisible());
  assert.ok(await plain.locator("noscript").isVisible());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
