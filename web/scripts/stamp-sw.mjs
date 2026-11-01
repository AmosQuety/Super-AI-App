// Run after `vite build`: gives dist/sw.js a cache name that follows the built page.
//   node scripts/stamp-sw.mjs [distFolder]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stampServiceWorker, versionFromBuild } from "./sw-version.mjs";

const dist = path.resolve(process.argv[2] ?? "dist");

try {
  const version = versionFromBuild(readFileSync(path.join(dist, "index.html"), "utf8"));
  const workerPath = path.join(dist, "sw.js");
  writeFileSync(workerPath, stampServiceWorker(readFileSync(workerPath, "utf8"), version));
  console.log(`service worker stamped: xemora-${version}`);
} catch (error) {
  console.error(`stamp-sw failed: ${error.message}`);
  process.exit(1);
}
