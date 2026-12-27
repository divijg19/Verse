// Optional end-to-end check for a locally served default fixture. See RUNNING.md.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { launch } from "./browser";
const root = process.argv[2] ?? "http://localhost:4000";
const browser = await launch(root);
async function checkRecovery() {
  const page = await browser.newPage();
  const key = "verse.reader.draft";
  const original = JSON.stringify({
    title: "",
    body: "Keep this poem",
    byline: "",
  });
  const write = async () => {
    await page.click("[value=write]+span");
    await page.waitForSelector("#draft-body");
    assert.equal(await page.inputValue("#draft-body"), "Keep this poem");
  };
  await page.goto(root);
  await page.evaluate(
    ({ key, original }) => {
      localStorage.setItem(key, original);
      sessionStorage.setItem(key, "{invalid");
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (this === sessionStorage && k === key)
          throw new DOMException("quota", "QuotaExceededError");
        set.call(this, k, v);
      };
    },
    { key, original },
  );
  await write();
  await page.click("[popovertarget=draft-settings]");
  await page.click("#persist");
  assert.ok(await page.isChecked("#persist"));
  assert.equal(
    await page.evaluate((k) => localStorage.getItem(k), key),
    original,
  );
  assert.match((await page.textContent("#storage-note"))!, /Unable to change/);
  await page.reload();
  await write();
  await page.click("[popovertarget=draft-settings]");
  await page.evaluate(() => {
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) {
      if (this === localStorage) throw Error("Device storage blocked");
      remove.call(this, k);
    };
  });
  await page.click("#persist");
  assert.ok(await page.isChecked("#persist"));
  page.once("dialog", (d) => d.accept());
  await page.click("#clear-draft");
  assert.match((await page.textContent("#storage-note"))!, /Could not clear/);
  assert.equal(await page.inputValue("#draft-body"), "Keep this poem");
  await page.reload();
  await write();
  await page.click("[popovertarget=draft-settings]");
  await page.click("#persist");
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), null);
  await page.reload();
  await page.evaluate(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("Device storage blocked");
      },
    });
  });
  await write();
  await page.click("[popovertarget=draft-settings]");
  await page.click("#persist");
  assert.equal(await page.isChecked("#persist"), false);
  assert.equal(
    await page.evaluate((k) => sessionStorage.getItem(k), key),
    original,
  );
  await page.close();
  console.log(
    "Draft recovery: malformed JSON, blocked reads, failed writes, rollback and failed clearing passed",
  );
}

async function checkLoading() {
  const page = await browser.newPage();
  await page.route("**/activities.*.js", (route) => route.abort(), {
    times: 1,
  });
  await page.goto(root);
  await page.click("[value=inkling]+span");
  await page.waitForSelector("#inkling .composition");
  await page.getByRole("button", { name: "Reload page" }).click();
  await page.waitForSelector("#welcome");
  await page.route(
    "**/search.json",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.click("[value=wander]+span");
  await page.getByRole("button", { name: "Retry" }).click();
  await page.waitForSelector("#read-selection");
  const first = await page.getAttribute("#read-selection", "href");
  await page.click("[value=wordplay]+span");
  await page.waitForSelector("#puzzle button");
  const daily = await page.locator("#puzzle button").allTextContents();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  await page.clock.setFixedTime(tomorrow);
  await page.click("[value=wander]+span");
  await page.waitForSelector("#read-selection");
  assert.notEqual(await page.getAttribute("#read-selection", "href"), first);
  await page.click("[value=wordplay]+span");
  await page.waitForSelector("#puzzle button");
  assert.notDeepEqual(
    await page.locator("#puzzle button").allTextContents(),
    daily,
  );
  await page.close();
  console.log(
    "Missing module, interrupted collection recovery and daily rollover passed",
  );
}
async function checkLongCard() {
  const page = await browser.newPage();
  await page.goto(root);
  await page.click("[value=write]+span");
  await page.waitForSelector("#draft-body");
  await page.evaluate(() => {
    window.measures = 0;
    window.drawn = [];
    const { measureText, fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.measureText = function (text) {
      window.measures++;
      return measureText.call(this, text);
    };
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      window.drawn.push(args[0]);
      return fillText.apply(this, args);
    };
  });
  await page.fill("#draft-body", "👩🏽‍🌾".repeat(4000) + "\n\nLast line");
  await page.click("[popovertarget=draft-export]");
  await page.click("#make-card");
  await page.waitForSelector("canvas");
  const { drawn, measures } = await page.evaluate(() => ({
    drawn: window.drawn,
    measures: window.measures,
  }));
  assert.ok(measures > 0 && measures < 1000, `measured ${measures} fragments`);
  assert.ok(drawn.includes("Excerpt"));
  assert.ok(
    drawn.every((line) => line === "Excerpt" || !line.split("👩🏽‍🌾").join("")),
  );
  await page.click("[popovertarget=lines]");
  await page.fill("#first", "2");
  await page.fill("#last", "2");
  assert.equal(await page.isVisible("canvas"), false);
  await page.fill("#last", "3");
  await page.waitForSelector("canvas");
  await page.close();
  console.log(
    `Long personal card: ${measures} measurements for 4,000 graphemes; intact clusters, isolated metadata and blank selection passed`,
  );
}
try {
  await checkRecovery();
  await checkLoading();
  await checkLongCard();
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const requests: string[] = [],
    errors: Error[] = [];
  page.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(e));
  const click = (s: string) => page.locator(s).click();
  const mode = (value: string) => click(`[name=mode][value=${value}]+span`);
  const menu = async (id: string) => {
    await click(`[popovertarget=${id}]:not([popovertargetaction=hide])`);
    await visible(`#${id}:popover-open`);
    const differences = await page.evaluate((id) => {
      const trigger = document.querySelector(`[popovertarget=${id}]`);
      const typography = (el: Element) => {
        const style = getComputedStyle(el);
        return [
          style.fontFamily,
          style.fontSize,
          style.fontWeight,
          style.letterSpacing,
          style.textTransform,
          style.lineHeight,
        ].join("/");
      };
      if (!trigger) throw new Error(`Missing trigger for ${id}`);
      return [
        ...document.querySelectorAll(
          `#${id}[data-menu] :is(a,button,.segments span), #${id}:is(#type) .segments span`,
        ),
      ]
        .filter((item) => typography(item) !== typography(trigger))
        .map((item) => item.textContent);
    }, id);
    assert.deepEqual(differences, [], id);
  };
  const key = (k: string) => page.keyboard.press(k);
  const visible = (s: string) => page.locator(s).waitFor();
  const fit = async () =>
    assert.deepEqual(
      await page.evaluate(() => {
        const doc = document.documentElement;
        return [
          doc.scrollHeight - innerHeight,
          doc.scrollWidth - innerWidth,
          scrollY,
          document.querySelector(".public-shell")!.scrollWidth - innerWidth > 1,
        ];
      }),
      [0, 0, 0, false],
    );
  await page.goto(root);
  await visible("#welcome");
  assert.equal(await page.isVisible("#inkling"), false);
  assert.equal(await page.isVisible("#wordplay"), false);
  assert.equal(await page.locator(".recent a").count(), 3);
  assert.ok(!requests.some((url) => /search\.json|activities\./.test(url)));
  await key("Tab");
  await key("Enter");
  await visible("#portfolio-switcher");
  await key("Tab");
  await key("Escape");
  assert.equal(
    await page.evaluate(() => document.activeElement?.className),
    "brand-pill",
  );
  await menu("portfolio-switcher");
  await key("Escape");
  await click(".opening");
  await visible("#about:modal");
  assert.equal(
    await page.getAttribute("#tab-overview", "aria-selected"),
    "true",
  );
  await key("ArrowLeft");
  await visible("#about-building");
  await key("Home");
  await key("ArrowRight");
  await visible("#about-experiences");
  await key("Escape");
  assert.equal(
    await page.evaluate(() => document.activeElement?.className),
    "opening",
  );
  await click(".opening");
  await visible("#about-overview");
  await click("[data-portfolios]");
  await visible("#portfolio-switcher:popover-open");
  await key("Escape");
  await click(".opening");
  await page.mouse.click(1, 1);
  assert.equal(await page.isVisible("#about"), false);
  assert.ok(!requests.some((url) => /search\.json|activities\./.test(url)));
  await click(".opening");
  await click("#tab-experiences");
  await click("[data-try-activities] [value=inkling]");
  await visible("#again");
  await menu("word-locks");
  const firstWord = await page.textContent(".composition button:first-child");
  await key("Tab");
  await key("Space");
  assert.ok(
    await page.isChecked("#locks .word-row:first-child input[type=checkbox]"),
  );
  await key("Space");
  await click("#locks .word-row:first-child label");
  assert.equal(
    await page.textContent("#locks .word-row:first-child label span"),
    firstWord,
  );
  await visible("#word-locks:popover-open");
  await key("Escape");
  await menu("word-tone");
  await key("Tab");
  await key("ArrowDown");
  await key("Enter");
  assert.equal(await page.inputValue("[name=tone]:checked"), "Quiet");
  assert.equal(await page.isVisible("#word-tone"), false);
  await menu("word-tone");
  await click("#word-tone [value=Strange]+span");
  const previous = await page.textContent(".composition");
  await menu("word-style");
  await click("#word-style [value=Fragments]+span");
  await menu("word-locks");
  await click("#locks .word-row:first-child button[aria-label]");
  const custom = "अम्बर & <my own>";
  await page.fill("#locks input[type=text]:visible", custom);
  await key("Enter");
  await click("#locks .word-row:nth-child(2) label");
  await click("#locks .word-row:nth-child(3) label");
  assert.ok(await page.isDisabled("#again"));
  assert.ok(await page.isDisabled("[popovertarget=word-tone]"));
  assert.equal(
    await page.textContent("[popovertarget=word-locks]"),
    "Lock · 3",
  );
  const fragments = await page.textContent(".composition");
  assert.equal(fragments!.split("\n")[0], custom);
  await key("Escape");
  await menu("word-options");
  await click("#copy-words");
  await page.waitForFunction(
    () => document.querySelector("#activity-status")?.textContent === "Copied.",
  );
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    fragments,
  );
  await menu("word-style");
  await click("#word-style [value=Words]+span");
  assert.equal(await page.textContent(".composition"), previous);
  await key("Escape");
  await click("#again");
  const verse = await page.textContent(".composition");
  await menu("word-options");
  await click("#prompt-back");
  assert.equal(await page.textContent(".composition"), previous);
  await menu("word-options");
  await click("#prompt-forward");
  await key("Escape");
  await click("#return-home");
  await visible("#welcome");
  await mode("inkling");
  assert.equal(await page.textContent(".composition"), verse);
  assert.equal(
    await page.textContent(".composition button:first-child"),
    firstWord,
  );
  await menu("word-options");
  await click("#send-words");
  await visible("#draft-body");
  assert.equal(await page.inputValue("#draft-body"), verse);
  for (const append of [false, true]) {
    await mode("inkling");
    await menu("word-style");
    await click("#word-style [value=Fragments]+span");
    await menu("word-options");
    assert.equal(await page.textContent(".composition"), fragments);
    page.once("dialog", (dialog) =>
      append ? dialog.accept() : dialog.dismiss(),
    );
    await click("#send-words");
    await visible("#draft-body");
    assert.equal(
      await page.inputValue("#draft-body"),
      append ? `${verse}\n\n${fragments}` : verse,
    );
  }
  assert.ok(
    !requests.some(
      (url) =>
        url.includes("/prompt") || decodeURIComponent(url).includes("अम्बर"),
    ),
  );
  assert.ok(!requests.some((url) => url.endsWith("/search.json")));
  const privateText = "A visitor’s line\n    👩🏽‍🌾  साँझ\n\n夜 <script> & silence";
  const outgoing = requests.length;
  await page.fill("#draft-title", "Test");
  await page.fill("#draft-body", privateText);
  await menu("draft-settings");
  await page.fill("#byline", "Visitor");
  await key("Escape");
  await click("#writing-focus");
  await key("Escape");
  assert.equal(
    await page.getAttribute("#writing-focus", "aria-pressed"),
    "false",
  );
  const expected = "Test\n\n" + privateText + "\n\n— Visitor";
  await menu("draft-export");
  await click("#copy-draft");
  await page.waitForFunction(
    () => document.querySelector("#activity-status")?.textContent === "Copied.",
  );
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    expected,
  );
  const download = async (selector: string) => {
    const file = page.waitForEvent("download");
    await click(selector);
    return readFile(await (await file).path());
  };
  await menu("draft-export");
  assert.equal((await download("#download-draft")).toString(), expected);
  await menu("draft-export");
  await click("#make-card");
  await visible("canvas");
  for (const height of [1200, 1500, 630]) {
    await menu("formats");
    await click(`[name=shape][value="${height}"]+span`);
    await key("Escape");
    assert.equal(
      await page
        .locator("canvas")
        .evaluate((e) => (e as HTMLCanvasElement).height),
      height,
    );
  }
  await menu("lines");
  await page.fill("#last", "1");
  await key("Escape");
  assert.match((await page.textContent("figcaption"))!, /Excerpt/);
  await menu("export-card");
  const png = await download("[data-share-action=card]");
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  await click("#back-to-draft");
  assert.equal(await page.inputValue("#draft-body"), privateText);
  assert.ok(
    requests.slice(outgoing).every((url) => url.endsWith("/__verse/revision")),
  );
  assert.equal(
    await page.evaluate(() => localStorage.getItem("verse.reader.draft")!),
    null,
  );
  await page.reload();
  await mode("write");
  await visible("#draft-body");
  assert.equal(await page.inputValue("#draft-body"), privateText);
  await menu("draft-settings");
  await click("#persist");
  assert.ok(
    await page.evaluate(
      () =>
        !!localStorage.getItem("verse.reader.draft") &&
        !sessionStorage.getItem("verse.reader.draft"),
    ),
  );
  const second = await page.context().newPage();
  await second.goto(root);
  await second.click("[value=write]+span");
  await second.waitForSelector("#draft-body");
  assert.equal(await second.inputValue("#draft-body"), privateText);
  await page.bringToFront();
  page.once("dialog", (d) => d.accept());
  await click("#clear-draft");
  await key("Escape");
  assert.ok(
    await page.evaluate(
      () =>
        !localStorage.getItem("verse.reader.draft") &&
        !sessionStorage.getItem("verse.reader.draft"),
    ),
  );
  await second.fill("#draft-body", "Other tab");
  assert.ok(
    await second.evaluate(
      () =>
        !localStorage.getItem("verse.reader.draft") &&
        JSON.parse(sessionStorage.getItem("verse.reader.draft")!).body ===
          "Other tab",
    ),
  );
  await second.close();
  console.log(
    "Inkling, draft privacy, recovery, cross-tab clearing, clipboard, UTF-8 text, card sizing and PNG passed",
  );
  await mode("wander");
  await visible("#read-selection");
  const works = new Set();
  for (let i = 0; i < 24; i++) {
    if (i) await click("#next");
    works.add(await page.getAttribute("#read-selection", "href"));
  }
  assert.equal(works.size, 24);
  await click("#previous");
  assert.equal(
    await page.getAttribute("#read-selection", "href"),
    [...works][22],
  );
  await click("#keep");
  assert.equal(await page.getAttribute("#keep", "aria-pressed"), "true");
  await mode("wordplay");
  await visible("#puzzle button:first-child");
  const daily = await page.locator("#puzzle button").allTextContents();
  await click("#new-game");
  await click("#daily");
  assert.deepEqual(
    await page.locator("#puzzle button").allTextContents(),
    daily,
  );
  for (let attempt = 0; attempt < daily.length; attempt++) {
    await click("#hint");
    const hint = (await page.textContent("#answer"))!;
    if (hint === "All lines are in place.") break;
    const target = await page.locator("#puzzle button").allTextContents();
    // A daily shuffle may already have one or more lines in the right place.
    const match = /^Line (\d+): (.*)$/u.exec(hint);
    assert.ok(match, hint);
    const i = Number(match[1]) - 1;
    const j = target.indexOf(match[2]!, i + 1);
    assert.ok(j > i, hint);
    await click(`#puzzle button:nth-child(${i + 1})`);
    await click(`#puzzle button:nth-child(${j + 1})`);
  }
  await click("#check");
  await visible("#original");
  await click("[value=missing]+span");
  await click("#puzzle button:first-child");
  await visible("#original");
  assert.ok((await page.getAttribute("#original", "href"))?.includes("/w/"));
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 720],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await click("#return-home");
    await click(".opening");
    await click("#tab-stack");
    await visible("#about-stack");
    const bounds = await page.locator("#about").boundingBox();
    assert.ok(
      bounds &&
        bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= width + 1 &&
        bounds.y + bounds.height <= height + 1,
    );
    await click("#about .about-actions [popovertargetaction=hide]");
    const anchors = () =>
      page.evaluate(() =>
        [".modes", ".work-grid"].map(
          (selector) =>
            document.querySelector(selector)!.getBoundingClientRect().top,
        ),
      );
    const baseline = await anchors();
    for (const name of ["inkling", "write", "wander", "wordplay"]) {
      await mode(name);
      await visible("#" + name);
      assert.deepEqual(await anchors(), baseline);
      const cards = await page
        .locator(".work-card")
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      assert.equal(new Set(cards).size, 1);
      if (name === "wander" || name === "inkling") {
        const selector = name === "wander" ? "#next" : "#again";
        await visible(selector);
        if (name === "inkling") {
          const tops = await page
            .locator("#word-tools .cluster>button")
            .evaluateAll((buttons) =>
              buttons.map((button) => (button as HTMLElement).offsetTop),
            );
          assert.equal(new Set(tops.slice(0, 3)).size, 1);
          assert.ok(
            tops.length >= 5 && tops[3]! > tops[0]! && tops[3] === tops[4],
          );
        }
        // Compare layout positions independently of the one-pixel hover lift.
        const top = () =>
          page
            .locator(selector)
            .evaluate((el) => (el as HTMLElement).offsetTop);
        const initial = await top();
        for (let j = 0; j < 4; j++) {
          await click(selector);
          assert.equal(await top(), initial);
        }
        await menu(name === "wander" ? "directions" : "word-options");
        await key("Escape");
      }
      await fit();
    }
  }
  await page.goto(root + "/archive#saved");
  await visible("#shelf");
  assert.equal(await page.locator(".work-row:visible").count(), 1);
  await page.selectOption("#shelf", "all");
  await menu("calendar");
  await click("#calendar [aria-pressed]:first-of-type");
  const selected = await page.textContent("#toggle-calendar");
  await menu("calendar");
  await page.locator("#calendar select").selectOption({ index: 1 });
  await key("Escape");
  assert.equal(await page.textContent("#toggle-calendar"), selected);
  await click(".public-rail--left a");
  await visible("#welcome");
  await click(".work-card:first-child");
  await visible(".work-colophon #another");
  const homeLink = async () =>
    assert.equal(
      await page
        .locator(".public-rail--left a")
        .evaluate((a) => (a as HTMLAnchorElement).href),
      new URL(root).href,
    );
  await homeLink();
  await menu("copy");
  await key("Escape");
  await click(".public-rail--bottom a");
  await visible("canvas");
  await homeLink();
  assert.equal(
    await page
      .locator(".public-rail--bottom a")
      .evaluate((a) => (a as HTMLAnchorElement).href),
    root + "/archive",
  );
  assert.equal(await page.locator(".public-rail [aria-current]").count(), 0);
  await menu("papers");
  await key("Escape");
  await menu("type");
  await key("Escape");
  await click(".public-rail--bottom a");
  await visible("#shelf");
  await page.selectOption("#shelf", "history");
  assert.equal(await page.locator(".archive-entry:visible").count(), 1);
  await page.fill("#archive-search", "no-match-xyz");
  assert.equal(await page.locator(".archive-entry:visible").count(), 0);
  await page.fill("#archive-search", "");
  await page.selectOption("#shelf", "unread");
  assert.equal(await page.locator(".archive-entry:visible").count(), 23);
  await page.selectOption("#shelf", "all");
  assert.equal(await page.locator(".archive-entry:visible").count(), 24);
  await fit();
  console.log(
    "Opening view, stable controls, card row, menu typography and navigation passed",
  );
  assert.deepEqual(errors, []);
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto(root);
  await staticPage.click(".opening");
  await staticPage.waitForSelector("#about-building");
  await staticPage.keyboard.press("Escape");
  await staticPage.click(".recent a:first-of-type");
  await staticPage.waitForSelector(".poem");
  console.log(
    "Wander, Wordplay games, viewport containment, Saved, calendar and static reading passed",
  );
} finally {
  await browser.close();
}

declare global {
  interface Window {
    measures: number;
    drawn: string[];
  }
}
