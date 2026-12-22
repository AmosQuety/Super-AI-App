import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { sentryOptions } from "../src/utils/sentry";

// No DSN: Sentry stays off (local runs and tests send nothing).
assert.equal(sentryOptions({}), null);
assert.equal(sentryOptions({ SENTRY_DSN: "  " }), null);

const on = sentryOptions({ SENTRY_DSN: "https://key@o1.ingest.sentry.io/2", NODE_ENV: "production", RENDER_GIT_COMMIT: "abc123" });
assert.ok(on);
assert.equal(on.dsn, "https://key@o1.ingest.sentry.io/2");
assert.equal(on.environment, "production");
assert.equal(on.release, "abc123");
assert.equal(on.tracesSampleRate, 1);
assert.equal(on.enableLogs, true);

// The trace share can be lowered; nonsense falls back to every request.
assert.equal(sentryOptions({ SENTRY_DSN: "x", SENTRY_TRACES_SAMPLE_RATE: "0.2" })?.tracesSampleRate, 0.2);
assert.equal(sentryOptions({ SENTRY_DSN: "x", SENTRY_TRACES_SAMPLE_RATE: "lots" })?.tracesSampleRate, 1);
assert.equal(sentryOptions({ SENTRY_DSN: "x", SENTRY_TRACES_SAMPLE_RATE: "5" })?.tracesSampleRate, 1);

// Sentry must start before anything else loads: the old setup defined initSentry() and never
// called it, so the backend sent Sentry nothing for months.
const index = readFileSync(path.resolve(__dirname, "../src/index.ts"), "utf8");
const firstImport = index.split("\n").find((line) => line.startsWith("import "));
assert.equal(firstImport?.trim(), 'import "./instrument";', "src/index.ts must import ./instrument first");
const instrument = readFileSync(path.resolve(__dirname, "../src/instrument.ts"), "utf8");
assert.ok(instrument.includes("Sentry.init("), "src/instrument.ts must call Sentry.init");

console.log("sentryOptions tests passed");
