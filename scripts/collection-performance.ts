import assert from "node:assert/strict";
import { launch } from "./browser";

const root = process.argv[2] ?? "http://localhost:4000";
const browser = await launch(root);
try {
  for (const n of [1000, 5000]) {
    const page = await browser.newPage({
      reducedMotion: "reduce",
      viewport: { width: 1280, height: 800 },
    });
    const errors: Error[] = [];
    page.on("pageerror", (e) => errors.push(e));
    await page.route(root + "/archive", async (route) => {
      const response = await route.fetch();
      const source = await response.text();
      const rows = source.match(/<li class="archive-entry".*?<\/li>/gs)!;
      const entries = Array.from({ length: n }, (_, i) =>
        rows[i % rows.length]!.replace(
          /data-id="[^"]+"/g,
          `data-id="public-${i}"`,
        ),
      ).join("");
      await route.fulfill({
        response,
        body: source.replace(
          /(<ol [^>]*id="archive-results">).*?(<\/ol>)/s,
          (_, start, end) => start + entries + end,
        ),
      });
    });
    await page.goto(root + "/archive");
    const timings = await page.evaluate(async () => {
      const input = document.querySelector<HTMLInputElement>(
        "[data-archive-search] input",
      )!;
      const gaps = [];
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame);
        const t = performance.now();
        input.value = ["a", "the", "abc", "light", ""][i % 5]!;
        input.dispatchEvent(new Event("input"));
        document.body.getBoundingClientRect();
        gaps.push(performance.now() - t);
      }
      return gaps.sort((a, b) => a - b);
    });
    console.log(
      n,
      "archive filter+layout ms P50/P95",
      timings[9]!.toFixed(1),
      timings[18]!.toFixed(1),
    );
    assert.equal(await page.locator(".archive-entry").count(), 40);
    await page.click(".archive-more");
    assert.equal(await page.locator(".archive-entry").count(), 80);
    assert.match(
      await page.innerText("[data-archive-search] [role=status]"),
      new RegExp(`80 of ${n} `),
    );
    await page.route(root + "/cosmos", async (route) => {
      const response = await route.fetch();
      const catalog = Array.from(
        { length: n },
        (_, i) =>
          `<button data-work="public-${i}" data-path="/w/public-${i}">Work ${i}</button>`,
      ).join("");
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          /<div class="catalog">.*?<\/div>/s,
          `<div class="catalog">${catalog}</div>`,
        ),
      });
    });
    await page.goto(root + "/cosmos");
    if (n === 5000) await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForSelector("#explore");
    await page.click("#space");
    await page.click('[data-address="0:0:0"]');
    await page.waitForSelector("[data-cluster]");
    const groups = page.locator(".target[data-work]");
    assert.ok((await groups.count()) <= 10);
    const centres = await groups.evaluateAll((nodes) =>
      nodes.every((node) => {
        const b = node.getBoundingClientRect();
        return node.contains(
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
        );
      }),
    );
    assert.ok(centres);
    await page.locator("[data-cluster]").first().click();
    assert.match(await page.innerText("#works-title"), /Cluster/);
    await page.keyboard.press("Escape");
    await page.click("#works");
    assert.equal(await page.locator(".catalog button").count(), 40);
    await page.getByRole("button", { name: "Show more" }).click();
    assert.equal(await page.locator(".catalog button").count(), 80);
    const all = await page.evaluate(() => {
      const more =
        document.querySelector<HTMLButtonElement>(".catalog + button")!;
      for (let i = 0; i < 125 && !more.hidden; i++) more.click();
      return new Set(
        [
          ...document.querySelectorAll<HTMLButtonElement>(".catalog button"),
        ].map((b) => b.dataset.path),
      ).size;
    });
    assert.equal(all, n);
    await page.fill("#collection input", `Work ${n - 1}`);
    await page.click(".catalog button");
    assert.equal(
      await page.getAttribute("#poem", "href"),
      `/w/public-${n - 1}`,
    );
    await page.click("#depth");
    await page.waitForSelector(`.target[data-work="${n - 1}"]:focus`);
    await page.keyboard.press("Enter");
    assert.equal(
      await page.getAttribute("#poem", "href"),
      `/w/public-${n - 1}`,
    );
    assert.deepEqual(errors, []);
    console.log(
      n,
      "cluster centres, catalogue paging, search and Locate passed",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
