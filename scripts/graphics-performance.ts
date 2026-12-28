import assert from "node:assert/strict";
import { launch } from "./browser";

const root = process.argv[2] ?? "http://localhost:4000";
const browser = await launch(root);
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const client = await page.context().newCDPSession(page);
  await page.goto(root + "/cosmos");
  await page.waitForSelector("#explore");
  const report = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const canvas = document.querySelector<HTMLCanvasElement>("#space")!;
    const rows = [];
    for (const selector of [
      "#explore",
      '[data-address="0:0:0"]',
      '[data-destination="phenomenon"]',
      "#next",
      "#back",
      "[data-destination=system]",
      "[data-destination=world]",
    ]) {
      const start = performance.now();
      document.querySelector<HTMLButtonElement>(selector)!.click();
      await frame();
      const first = performance.now() - start;
      while (canvas.hasAttribute("data-refining")) {
        if (performance.now() - start > 10000) throw Error("Terrain stalled");
        await frame();
      }
      for (let i = 0; i < 20; i++) await frame();
      const gaps = [];
      let last = performance.now();
      for (let i = 0; i < 60; i++) {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight" }),
        );
        await frame();
        const now = performance.now();
        gaps.push(now - last);
        last = now;
      }
      gaps.sort((a, b) => a - b);
      rows.push({
        scene: document.querySelector("h1")!.textContent,
        firstMs: Math.round(first),
        p50: gaps[29]!.toFixed(1),
        p95: gaps[56]!.toFixed(1),
        over50: gaps.filter((x) => x > 50).length,
        planet: canvas.dataset.planet,
      });
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "0" }));
      await frame();
    }
    return { rows, bytes: Number(canvas.dataset.surfaceBytes) };
  });
  console.table(report.rows);
  assert.ok(report.bytes > 0 && report.bytes <= 28800000);
  console.log("Three RGBA surfaces (bytes)", report.bytes);
  await page.click("#back");
  await page.click("#back");
  let baseline: { nodes: number; jsEventListeners: number } | undefined;
  for (let pass = 1; pass <= 3; pass++) {
    await page.evaluate(async () => {
      for (let i = 0; i < 20; i++) {
        for (const selector of ["[data-destination=phenomenon]", "#back"]) {
          document.querySelector<HTMLButtonElement>(selector)!.click();
          await new Promise(requestAnimationFrame);
        }
      }
    });
    await client.send("HeapProfiler.collectGarbage");
    const counts = await client.send("Memory.getDOMCounters");
    baseline ??= counts;
    assert.ok(
      counts.nodes <= baseline.nodes + 10 &&
        counts.jsEventListeners <= baseline.jsEventListeners + 2,
      "Scene nodes or listeners accumulated after GC",
    );
    console.log(
      pass * 20,
      "round trips",
      counts,
      "heap bytes",
      (await client.send("Runtime.getHeapUsage")).usedSize,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
