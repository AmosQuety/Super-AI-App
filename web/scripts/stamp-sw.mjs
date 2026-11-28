// Run after `vite build`: gives dist/sw.js a cache name that follows the built page.
//   node scripts/stamp-sw.mjs [distFolder]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { missingPrecacheEntries, precacheEntries, stampServiceWorker, versionFromBuild } from "./sw-version.mjs";

const dist = path.resolve(process.argv[2] ?? "dist");

try {
  const version = versionFromBuild(readFileSync(path.join(dist, "index.html"), "utf8"));
  const workerPath = path.join(dist, "sw.js");
  const worker = readFileSync(workerPath, "utf8");

  const inBuild = (entry) =>
    existsSync(path.join(dist, entry === "/" ? "index.html" : entry.replace(/^\//, "")));
  const missing = missingPrecacheEntries(precacheEntries(worker), inBuild);
  if (missing.length > 0) {
    throw new Error(`sw.js precaches files that are not in the build: ${missing.join(", ")}`);
  }

  writeFileSync(workerPath, stampServiceWorker(worker, version));
  console.log(`service worker stamped: xemora-${version}`);
} catch (error) {
  console.error(`stamp-sw failed: ${error.message}`);
  process.exit(1);
}
