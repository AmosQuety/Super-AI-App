import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { stampServiceWorker, versionFromBuild } from "../scripts/sw-version.mjs";
import { IDLE_BEFORE_RELOAD_MS, shouldReloadForUpdate } from "../src/utils/updateReload.ts";

const SW = `const CACHE_NAME = 'xemora-v5';\nself.addEventListener('install', () => {});\n`;

test("the cache name is replaced and nothing else in the worker changes", () => {
  const stamped = stampServiceWorker(SW, "abc123");
  assert.equal(stamped, SW.replace("xemora-v5", "xemora-abc123"));
});

test("a worker without a cache name fails the build instead of silently never updating", () => {
  assert.throws(() => stampServiceWorker("self.skipWaiting();", "abc123"), /CACHE_NAME/);
});

test("the version follows the built page: same page, same version; changed page, new version", () => {
  const page = '<script src="/assets/index-AAAA.js"></script>';
  assert.equal(versionFromBuild(page), versionFromBuild(page));
  assert.notEqual(versionFromBuild(page), versionFromBuild(page.replace("AAAA", "BBBB")));
  assert.equal(versionFromBuild(page), createHash("sha256").update(page).digest("hex").slice(0, 10));
});

function build(indexHtml: string, worker: string) {
  const dist = mkdtempSync(path.join(tmpdir(), "stamp-sw-"));
  mkdirSync(dist, { recursive: true });
  writeFileSync(path.join(dist, "index.html"), indexHtml);
  writeFileSync(path.join(dist, "sw.js"), worker);
  const run = spawnSync(process.execPath, [path.resolve("scripts/stamp-sw.mjs"), dist], { encoding: "utf8" });
  const stamped = run.status === 0 ? readFileSync(path.join(dist, "sw.js"), "utf8") : "";
  rmSync(dist, { recursive: true, force: true });
  return { status: run.status, stamped, stderr: run.stderr };
}

test("the build step stamps dist/sw.js from dist/index.html", () => {
  const html = '<script src="/assets/index-AAAA.js"></script>';
  const result = build(html, SW);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stamped.includes(`xemora-${versionFromBuild(html)}`));
  assert.ok(!result.stamped.includes("xemora-v5"));
});

test("the build step stops with a clear message when the worker cannot be stamped", () => {
  const result = build("<html></html>", "// no cache name here");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /CACHE_NAME/);
});

test("a tab that is hidden may reload", () => {
  assert.equal(shouldReloadForUpdate({ hidden: true, idleMs: 0, hasUnsentText: false }), true);
});

test("a tab that has been idle long enough may reload, a busy one may not", () => {
  assert.equal(shouldReloadForUpdate({ hidden: false, idleMs: IDLE_BEFORE_RELOAD_MS, hasUnsentText: false }), true);
  assert.equal(shouldReloadForUpdate({ hidden: false, idleMs: IDLE_BEFORE_RELOAD_MS - 1, hasUnsentText: false }), false);
  assert.equal(shouldReloadForUpdate({ hidden: false, idleMs: 0, hasUnsentText: false }), false);
});

test("a half-written message is never thrown away, even in a hidden or idle tab", () => {
  assert.equal(shouldReloadForUpdate({ hidden: true, idleMs: 10 * IDLE_BEFORE_RELOAD_MS, hasUnsentText: true }), false);
});
