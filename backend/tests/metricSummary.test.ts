import "./support/testEnvironment";
import assert from "node:assert/strict";
import {
  MAX_METRIC_KEYS,
  countSecurityEvent,
  setSecurityMetricSink,
  startMetricSummary,
  takeMetricSummary,
} from "../src/utils/securityMetrics";

function drain() {
  takeMetricSummary();
}

function countsAreKeptByNameAndAttributesAndEmptiedWhenTaken() {
  setSecurityMetricSink(undefined);
  drain();
  countSecurityEvent("auth.sign_in.failed", { reason: "unknown_email" });
  countSecurityEvent("auth.sign_in.failed", { reason: "unknown_email" });
  countSecurityEvent("auth.sign_in.failed", { reason: "wrong_password" });
  countSecurityEvent("auth.face_login.locked", {});
  assert.deepEqual(takeMetricSummary(), {
    "auth.sign_in.failed{reason=unknown_email}": 2,
    "auth.sign_in.failed{reason=wrong_password}": 1,
    "auth.face_login.locked": 1,
  });
  assert.equal(takeMetricSummary(), null, "taking the summary empties it");
}

function attributeOrderDoesNotMatter() {
  drain();
  countSecurityEvent("graphql.client_error", { code: "A", operation: "x" });
  countSecurityEvent("graphql.client_error", { operation: "x", code: "A" });
  assert.deepEqual(takeMetricSummary(), { "graphql.client_error{code=A,operation=x}": 2 });
}

function theTableCannotGrowWithoutBound() {
  drain();
  for (let i = 0; i < MAX_METRIC_KEYS + 200; i++) countSecurityEvent("flood", { id: String(i) });
  const summary = takeMetricSummary()!;
  assert.ok(Object.keys(summary).length <= MAX_METRIC_KEYS + 1);
  assert.ok((summary["metrics.dropped"] ?? 0) >= 200, "what was not kept is counted");
}

async function aSummaryLineIsWrittenOnTheIntervalOnlyWhenSomethingHappened() {
  drain();
  const lines: string[] = [];
  const stop = startMetricSummary({ intervalMs: 20, write: (line) => lines.push(line) });
  await new Promise((resolve) => setTimeout(resolve, 70));
  assert.deepEqual(lines, [], "a quiet period writes nothing");

  countSecurityEvent("auth.sign_in.locked", { scope: "email" });
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.message, "security metrics");
  assert.deepEqual(entry.metrics, { "auth.sign_in.locked{scope=email}": 1 });
  assert.ok(entry.windowSeconds >= 0);
  assert.ok(Date.parse(entry.timestamp) > 0);
  stop();
}

async function stoppingFlushesWhatIsLeftAndStopsTheTimer() {
  drain();
  const lines: string[] = [];
  const stop = startMetricSummary({ intervalMs: 10_000, write: (line) => lines.push(line) });
  countSecurityEvent("late.event", {});
  stop();
  assert.equal(lines.length, 1, "a shutdown does not lose the last counts");
  assert.deepEqual(JSON.parse(lines[0]).metrics, { "late.event": 1 });
  countSecurityEvent("after.stop", {});
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(lines.length, 1);
}

function aReplacementSinkStillReceivesEveryCount() {
  drain();
  const seen: string[] = [];
  setSecurityMetricSink((name) => void seen.push(name));
  try {
    countSecurityEvent("x", {});
  } finally {
    setSecurityMetricSink(undefined);
  }
  assert.deepEqual(seen, ["x"]);
  assert.equal(takeMetricSummary(), null, "a replaced sink means the summary is not fed");
}

async function main() {
  countsAreKeptByNameAndAttributesAndEmptiedWhenTaken();
  attributeOrderDoesNotMatter();
  theTableCannotGrowWithoutBound();
  await aSummaryLineIsWrittenOnTheIntervalOnlyWhenSomethingHappened();
  await stoppingFlushesWhatIsLeftAndStopsTheTimer();
  aReplacementSinkStillReceivesEveryCount();
  console.log("metricSummary tests passed");
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
