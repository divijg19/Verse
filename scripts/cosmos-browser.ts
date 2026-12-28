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
    if (!touch) {
      await page.keyboard.press("Enter");
      await page.waitForSelector('[data-scale="field"] #objects[inert]', {
        state: "attached",
      });
      await page.keyboard.press("Escape");
      await page.waitForSelector("#explore:focus");
      await select("#motion");
    }
    assert.equal(
      await page.getAttribute("#motion", "aria-label"),
      "Resume motion",
    );
    await select("#help");
    await page.keyboard.press("Escape");
    if (touch) await page.touchscreen.tap(width / 2, height / 2);
    else await page.locator("#explore").press("Enter");
    await page.waitForSelector('[data-scale="field"] .target[style]');
    assert.ok((await page.locator(".target").count()) > 3);
    const origin = '[data-address="0:0:0"]';
    if (width === 320) {
      const checked = await page.evaluate(async () => {
        const seen = new Set<string>();
        for (let i = 0; i < 24; i++) {
          const nodes = document.querySelectorAll<HTMLElement>(
            ".target[data-address]",
          );
          if (nodes.length !== 5) throw new Error("Unexpected sector size");
          for (const node of nodes) {
            const box = node.getBoundingClientRect();
            const top = document.elementFromPoint(
              box.left + box.width / 2,
              box.top + box.height / 2,
            );
            if (!node.contains(top))
              throw new Error(`Obstructed galaxy ${node.dataset.address}`);
            seen.add(node.dataset.address!);
          }
          document.querySelector<HTMLButtonElement>("#next")!.click();
          await new Promise(requestAnimationFrame);
        }
        return seen.size;
      });
      assert.equal(checked, 120);
      console.log(
        `Narrow touch viewport: ${checked} distinct galaxy centres reachable`,
      );
      await select('[aria-label="Reset view"]');
      await page.waitForSelector(origin);
    }
    await select("#next");
    await page.waitForSelector('[data-address="1:0:0"]');
    await select('[aria-label="Reset view"]');
    await page.waitForSelector(origin);
    await select(origin);
    await page.waitForSelector('[data-scale="galaxy"]');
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
        await page.waitForSelector('[data-scale="world"]');
        worlds.add(await page.innerText("h1"));
        const blocked = await page.evaluate(() =>
          [...document.querySelectorAll("footer button,footer a")]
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
    for (const name of ["Black hole", "Nebula", "Star cluster"]) {
      await page.getByRole("button", { name, exact: true }).click();
      assert.equal(await page.innerText("h1"), name);
      if (name === "Black hole" && width === 1280) {
        const strokes = await page.evaluate(async () => {
          const frame = () => new Promise(requestAnimationFrame);
          await frame();
          const ctx = document
            .querySelector<HTMLCanvasElement>("#space")!
            .getContext("2d")!;
          const stroke = ctx.stroke;
          let count = 0;
          ctx.stroke = function (...args: [] | [Path2D]) {
            count++;
            Reflect.apply(stroke, this, args);
          };
          try {
            document.dispatchEvent(
              new KeyboardEvent("keydown", { key: "ArrowRight" }),
            );
            await frame();
            return count;
          } finally {
            ctx.stroke = stroke;
          }
        });
        assert.ok(
          strokes < 20,
          "Accretion bands should be cached during orbit",
        );
      }
      await select("#back");
    }
    await select("#next");
    await page.waitForSelector("[data-destination=system]");
    assert.match(await page.innerText("#level"), /2$/);
    assert.ok(await page.isDisabled("#next"));
    await select("#previous");
    assert.match(await page.innerText("#level"), /1$/);
    await select("#depth");
    await page.waitForSelector('[data-scale="field"]');
    await select('[data-address="0:0:1"]');
    assert.equal(await page.innerText("h1"), "V–17");
    await select("#back");
    await select(origin);
    await select("#works");
    const works = page.locator(".catalog button");
    assert.equal(await works.count(), 24);
    assert.ok(
      new Set(
        await works.evaluateAll((els) =>
          els.map((el) => el.getAttribute("data-object")),
        ),
      ).size > 4,
    );
    const path = await works.last().getAttribute("data-path");
    await works.last().click();
    await page.waitForSelector("#poem");
    assert.equal(await page.getAttribute("#poem", "href"), path);
    assert.match(path!, /\/w\//);
    await select("#depth");
    await page.waitForSelector('[data-work="23"]:focus');
    await page.keyboard.press("Enter");
    assert.equal(await page.getAttribute("#poem", "href"), path);
    await select("#works");
    await select("#random-work");
    await page.waitForSelector("#poem");
    assert.notEqual(await page.getAttribute("#poem", "href"), path);
    await select("#back");
    await select("#back");
    await select("#back");
    await select(".home");
    await page.waitForSelector(".cosmos-link");
    await page.goBack();
    await page.waitForSelector("#explore");
    await page.close();
    console.log(
      `Cosmos ${width}×${height}: sectors, regions, orbit, reset, nine worlds, phenomena, published object diversity, locate, shuffle, Home and Back passed`,
    );
  }
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(root + "/cosmos");
  assert.ok(await plain.locator(".home").isVisible());
  assert.ok(await plain.locator("noscript").isVisible());
  const fallback = await browser.newPage({ reducedMotion: "reduce" });
  fallback.on("pageerror", (error) => errors.push(error));
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2" || type === "webgpu"
          ? null
          : Reflect.apply(get, this, [type, ...args]);
      },
    });
  });
  await fallback.goto(root + "/cosmos");
  await fallback.waitForSelector('[data-graphics="canvas"]');
  await fallback.click("#space");
  await fallback.click('[data-address="0:0:0"]');
  assert.equal(await fallback.getAttribute("main", "data-graphics"), "canvas");
  await fallback.click(".target");
  await fallback.click(".target");
  assert.equal(await fallback.getAttribute("main", "data-scale"), "world");
  await fallback.evaluate(() => new Promise(requestAnimationFrame));
  await fallback.waitForSelector("#space:not([data-refining])");
  // Compare the same frame after a round trip, independently of GPU drivers.
  const pixels = () =>
    fallback.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const canvas = document.querySelector<HTMLCanvasElement>("#space")!;
      const ctx = canvas.getContext("2d")!;
      const sample = ctx.getImageData(
        canvas.width / 2 - 100,
        canvas.height / 2 - 60,
        128,
        120,
      );
      return Array.from(sample.data.filter((_, i) => i % 64 === 0));
    });
  const surface = await pixels();
  assert.ok(new Set(surface).size > 12);
  await fallback.keyboard.press("ArrowRight");
  assert.notDeepEqual(await pixels(), surface);
  await fallback.keyboard.press("0");
  assert.deepEqual(await pixels(), surface);
  console.log("No-script navigation and Canvas fallback passed");
  if (process.env.VERSE_COSMOS_CATALOGUE === "1") {
    const page = await browser.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    page.on("pageerror", (error) => errors.push(error));
    await page.goto(root + "/cosmos");
    await page.waitForSelector("#explore");
    await page.tap("#space");
    await page.waitForSelector("[data-address]");
    const result = await page.evaluate(async () => {
      let visited = 0;
      const blocked: string[] = [];
      async function step(button: HTMLButtonElement) {
        button.click();
        await new Promise(requestAnimationFrame);
      }
      async function visit(selector: string, children?: () => Promise<void>) {
        const count = document.querySelectorAll(selector).length;
        for (let i = 0; i < count; i++) {
          const el = document.querySelectorAll<HTMLButtonElement>(selector)[i]!;
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );
          if (!el.contains(hit))
            blocked.push(
              `${el.textContent} under ${hit?.textContent?.slice(0, 32)}`,
            );
          await step(el);
          if (
            document.querySelector("main")!.dataset.scale !==
            (el.dataset.destination ?? "galaxy")
          )
            throw Error(`Failed to enter ${el.textContent}`);
          visited++;
          await children?.();
          await step(document.querySelector<HTMLButtonElement>("#back")!);
        }
      }
      for (let i = 0; i < 5; i++) {
        await visit("[data-address]", async () => {
          for (let n = 0; n < 2; n++) {
            if (n)
              await step(document.querySelector<HTMLButtonElement>("#next")!);
            await visit("[data-destination=system]", () =>
              visit("[data-destination=world]"),
            );
            await visit("[data-destination=phenomenon]");
          }
        });
        await step(document.querySelector<HTMLButtonElement>("#next")!);
      }
      return { visited, blocked };
    });
    assert.equal(result.visited, 550);
    assert.deepEqual(result.blocked, []);
    console.log(
      "All 550 destinations opened and their centres were reachable at 320×568",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
