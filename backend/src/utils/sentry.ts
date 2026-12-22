import type { NodeOptions } from "@sentry/node";

// The options Sentry is started with (see src/instrument.ts). Returns null when SENTRY_DSN is not
// set, so local runs and tests send nothing.
// SENTRY_TRACES_SAMPLE_RATE sets the share of requests traced (default 1, every request).
export function sentryOptions(env: NodeJS.ProcessEnv): NodeOptions | null {
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) return null;

  const parsed = Number(env.SENTRY_TRACES_SAMPLE_RATE);
  const tracesSampleRate =
    env.SENTRY_TRACES_SAMPLE_RATE !== undefined && Number.isFinite(parsed) && parsed >= 0 && parsed <= 1
      ? parsed
      : 1.0;

  return {
    dsn,
    environment: env.NODE_ENV || "development",
    release: env.RENDER_GIT_COMMIT || undefined,
    // Sends default PII such as the caller's IP address, as before.
    sendDefaultPii: true,
    tracesSampleRate,
    // Warnings and errors from the winston logger are also sent as Sentry logs (see logger.ts).
    enableLogs: true,
    // Profiles the traced requests.
    profileSessionSampleRate: 1.0,
    profileLifecycle: "trace",
  };
}
