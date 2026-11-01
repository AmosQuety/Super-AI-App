import { createHash } from "node:crypto";

// The browser installs a new service worker only when the worker file's bytes change, and open
// tabs reload when that happens (see src/utils/updateReload.ts). The cache name inside the file is
// what changes, and it is stamped from the built page: index.html names the hashed bundles, so the
// version changes exactly when the app's code changes, not on a deploy that changed nothing.
export function versionFromBuild(indexHtml) {
  return createHash("sha256").update(indexHtml).digest("hex").slice(0, 10);
}

const CACHE_NAME_LINE = /(const CACHE_NAME = ')[^']*(';)/;

export function stampServiceWorker(workerSource, version) {
  if (!CACHE_NAME_LINE.test(workerSource)) {
    throw new Error("sw.js has no `const CACHE_NAME = '...';` line to stamp, so tabs would never be told about a new version");
  }
  return workerSource.replace(CACHE_NAME_LINE, `$1xemora-${version}$2`);
}
