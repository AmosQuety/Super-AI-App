import * as Sentry from "@sentry/node";
import { logger } from "./logger";

// Counts security events (failed sign-ins, lockouts, refused requests) so a spike shows up even
// when no single account is involved, for example credential stuffing against unknown emails.
// Attributes must stay low-cardinality and free of personal data: a fixed reason, scope or code,
// never an email, address or user id.
//
// Counts are kept in memory and written as one summary line to the process output every few
// minutes (see startMetricSummary), which a host such as Render shows in its Logs page. They are
// also offered to Sentry, but the backend never starts Sentry (initSentry has no caller), so that
// part does nothing today; the summary line is what actually works.
type MetricSink = (name: string, attributes: Record<string, string>) => void;

export const MAX_METRIC_KEYS = 500;
const SUMMARY_EVERY_MS = 5 * 60_000;

const counts = new Map<string, number>();
let droppedWithoutRoom = 0;

function keyFor(name: string, attributes: Record<string, string>): string {
  const pairs = Object.keys(attributes)
    .sort()
    .map((attribute) => `${attribute}=${attributes[attribute]}`);
  return pairs.length === 0 ? name : `${name}{${pairs.join(",")}}`;
}

const summarySink: MetricSink = (name, attributes) => {
  const key = keyFor(name, attributes);
  if (!counts.has(key) && counts.size >= MAX_METRIC_KEYS) {
    droppedWithoutRoom++;
    return;
  }
  counts.set(key, (counts.get(key) ?? 0) + 1);
  Sentry.metrics.count(name, 1, { attributes });
};

let sink: MetricSink = summarySink;

// For tests: replace where counts go, or pass undefined to restore the default.
export function setSecurityMetricSink(replacement: MetricSink | undefined): void {
  sink = replacement ?? summarySink;
}

// Metrics must never break the request they describe.
export function countSecurityEvent(name: string, attributes: Record<string, string>): void {
  try {
    sink(name, attributes);
  } catch (error: any) {
    logger.warn("[metrics] could not count a security event", { name, message: error.message });
  }
}

// Everything counted since the last call, then starts again from zero; null when nothing happened.
export function takeMetricSummary(): Record<string, number> | null {
  if (counts.size === 0 && droppedWithoutRoom === 0) return null;
  const summary = Object.fromEntries(counts);
  if (droppedWithoutRoom > 0) summary["metrics.dropped"] = droppedWithoutRoom;
  counts.clear();
  droppedWithoutRoom = 0;
  return summary;
}

interface SummaryOptions {
  intervalMs?: number;
  write?: (line: string) => void;
}

// Writes the counts straight to standard output (the application logger drops anything below
// warning in production), only when something happened, and once more when stopped so a shutdown
// does not lose the last counts. The timer does not keep the process alive.
export function startMetricSummary(options: SummaryOptions = {}): () => void {
  const intervalMs = options.intervalMs ?? SUMMARY_EVERY_MS;
  const write = options.write ?? ((line: string) => void process.stdout.write(line));
  if (!(intervalMs > 0)) throw new Error(`interval must be positive, got ${intervalMs}`);

  let windowStart = Date.now();
  const flush = () => {
    const metrics = takeMetricSummary();
    const now = Date.now();
    if (metrics) {
      write(
        `${JSON.stringify({
          level: "info",
          message: "security metrics",
          metrics,
          windowSeconds: Math.round((now - windowStart) / 1000),
          timestamp: new Date(now).toISOString(),
        })}\n`,
      );
    }
    windowStart = now;
  };

  const timer = setInterval(flush, intervalMs);
  timer.unref();
  return () => {
    clearInterval(timer);
    flush();
  };
}
