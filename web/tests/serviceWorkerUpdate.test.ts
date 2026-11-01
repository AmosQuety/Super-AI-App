import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { missingPrecacheEntries, precacheEntries, stampServiceWorker, versionFromBuild } from "../scripts/sw-version.mjs";
import { IDLE_BEFORE_RELOAD_MS, hasUnsentText, shouldReloadForUpdate } from "../src/utils/updateReload.ts";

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


const LIVE_WORKER = readFileSync(path.resolve("public/sw.js"), "utf8");

test("the precache list of the real worker is read from its source", () => {
  assert.deepEqual(precacheEntries("const ASSETS = [\n  '/',\n  '/a.css',\n];"), ["/", "/a.css"]);
  assert.ok(precacheEntries(LIVE_WORKER).length >= 1);
});

// The bug this guards: the worker listed /index.css and /animation.css, which the build no longer
// produces. Fetching them failed, so installing the worker failed, so no browser ever received a
// new version and open tabs never reloaded.
test("every file the real worker precaches exists in the site", () => {
  const exists = (entry: string) =>
    entry === "/" || entry === "/index.html"
      ? existsSync(path.resolve("index.html"))
      : existsSync(path.resolve("public", entry.replace(/^\//, "")));
  const missing = missingPrecacheEntries(precacheEntries(LIVE_WORKER), exists);
  assert.deepEqual(missing, [], `sw.js precaches files that do not exist: ${missing.join(", ")}`);
});

test("the build stops when the worker names a file that is not in the build", () => {
  const worker = "const CACHE_NAME = 'xemora-v5';\nconst ASSETS = ['/', '/gone.css'];\n";
  const result = build("<html></html>", worker);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /gone\.css/);
});

type WorkerListener = (event: { waitUntil: (promise: Promise<unknown>) => void }) => void;

function installLiveWorker(failingUrl?: string) {
  const listeners: Record<string, WorkerListener> = {};
  const added: string[] = [];
  const fakeSelf = { addEventListener: (name: string, fn: WorkerListener) => (listeners[name] = fn), skipWaiting: () => undefined, clients: { claim: async () => undefined } };
  const fakeCaches = {
    open: async () => ({
      add: async (url: string) => {
        if (url === failingUrl) throw new Error(`404 ${url}`);
        added.push(url);
      },
      addAll: async (urls: string[]) => {
        if (failingUrl && urls.includes(failingUrl)) throw new Error(`404 ${failingUrl}`);
        added.push(...urls);
      },
    }),
    keys: async () => [],
  };
  new Function("self", "caches", "fetch", LIVE_WORKER)(fakeSelf, fakeCaches, async () => undefined);
  let finished: Promise<unknown> = Promise.resolve();
  listeners.install({ waitUntil: (promise) => (finished = promise) });
  return { finished, added };
}

test("the worker installs even when one precached file cannot be fetched", async () => {
  const victim = precacheEntries(LIVE_WORKER)[0];
  const { finished, added } = installLiveWorker(victim);
  await assert.doesNotReject(finished, "a failed precache must not stop a new version from installing");
  assert.ok(!added.includes(victim));
});

test("the worker installs normally when everything can be fetched", async () => {
  const { finished, added } = installLiveWorker();
  await assert.doesNotReject(finished);
  assert.deepEqual(added.sort(), [...precacheEntries(LIVE_WORKER)].sort());
});


// A draft is something the person typed and has not sent. Only fields they edited count, so a page
// that pre-fills a field (the settings page shows the saved name) never blocks an update, and a
// field with no type attribute, a password field or a contenteditable box is not missed.
const field = (value: string, connected = true) => ({ isConnected: connected, value });

test("nothing edited means no draft, however full the page's fields are", () => {
  assert.equal(hasUnsentText([]), false);
});

test("an edited field that still holds text is a draft, whatever kind of field it is", () => {
  assert.equal(hasUnsentText([field("half a message")]), true);
  assert.equal(hasUnsentText([{ isConnected: true, textContent: "typed into a contenteditable box" }]), true);
  assert.equal(hasUnsentText([field("s3cret-pass")]), true, "a half-filled password form is not thrown away either");
});

test("a field that was edited and then cleared, or holds only spaces, is not a draft", () => {
  assert.equal(hasUnsentText([field("")]), false);
  assert.equal(hasUnsentText([field("   \n ")]), false);
});

test("a field that has left the page is not a draft", () => {
  assert.equal(hasUnsentText([field("typed on a screen the person has since left", false)]), false);
});

test("one draft among several fields is enough to wait", () => {
  assert.equal(hasUnsentText([field(""), field("   "), field("this one counts")]), true);
});
