import assert from "node:assert/strict";
import { chromium } from "playwright-core";

export function launch(root: string) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(root).hostname));
  return chromium.launch({ executablePath: process.env.CHROMIUM });
}
