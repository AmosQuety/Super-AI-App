import * as Sentry from "@sentry/node";
import { logger } from "./logger";
import { countSecurityEvent } from "./securityMetrics";

// Refusals the caller can act on and that happen all day in a healthy system: an expired session,
// a wrong current password, a limit reached. They are counted, not logged as errors or sent to
// Sentry, so they do not bury real problems. Everything else stays loud, including a query the
// server cannot validate (GRAPHQL_VALIDATION_FAILED): that means a client is out of step with the
// schema, and it is how the wrong web GetTask query was found.
export const EXPECTED_CLIENT_ERROR_CODES = [
  "UNAUTHENTICATED",
  "BAD_USER_INPUT",
  "FORBIDDEN",
  "TOO_MANY_REQUESTS",
];

// Codes whose message is safe to show the user as it is; any other error is hidden behind
// "Internal Server Error" in production.
const EXPOSED_ERROR_CODES = [...EXPECTED_CLIENT_ERROR_CODES, "GRAPHQL_VALIDATION_FAILED", "BAD_REQUEST"];

export const isExposedError = (code: string): boolean => EXPOSED_ERROR_CODES.includes(code);
const isExpectedClientError = (code: string): boolean => EXPECTED_CLIENT_ERROR_CODES.includes(code);

export interface ErrorDetails {
  code: string;
  message: string;
  errorId: string;
  stack?: string;
  path?: readonly (string | number)[];
  locations?: unknown;
}

interface ReportingDependencies {
  log: { info: (message: string, meta?: object) => unknown; error: (message: string, meta?: object) => unknown };
  capture: (error: unknown) => unknown;
  count: (name: string, attributes: Record<string, string>) => void;
}

const defaults: ReportingDependencies = {
  log: logger,
  capture: (error) => Sentry.captureException(error),
  count: countSecurityEvent,
};

export function reportGraphQLError(
  details: ErrorDetails,
  original: unknown,
  deps: ReportingDependencies = defaults,
): void {
  const { code, message, errorId, stack, path, locations } = details;

  if (isExpectedClientError(code)) {
    deps.log.info(`[${code}] ${message}`, { errorId, path });
    deps.count("graphql.client_error", { code });
    return;
  }

  deps.capture(original);
  deps.log.error(`[${code}] ${message}`, { errorId, stack, path, locations });
}
