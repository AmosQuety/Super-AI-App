import * as Sentry from "@sentry/node";
import { GraphQLError, GraphQLFormattedError } from "graphql";
import { logger } from "./logger";
import { countSecurityEvent } from "./securityMetrics";

// Everyday refusals the caller can act on and that happen all day in a healthy system: an expired
// session, a wrong current password, a limit reached. Logged at info (hidden in production) and
// counted per operation, so they do not bury real problems but a spike still shows in the summary.
export const EXPECTED_CLIENT_ERROR_CODES = ["UNAUTHENTICATED", "BAD_USER_INPUT", "TOO_MANY_REQUESTS"];

// Rarer and worth seeing as they happen: FORBIDDEN is what probing for other people's data or for
// admin operations looks like. A warning reaches the production logs.
export const NOTABLE_CLIENT_ERROR_CODES = ["FORBIDDEN"];

// Codes whose message is safe to show the user as it is; any other error is hidden behind
// "Internal Server Error" in production. A query the server cannot validate stays loud
// (GRAPHQL_VALIDATION_FAILED): it means a client is out of step with the schema, and it is how the
// wrong web GetTask query was found.
const EXPOSED_ERROR_CODES = [
  ...EXPECTED_CLIENT_ERROR_CODES,
  ...NOTABLE_CLIENT_ERROR_CODES,
  "GRAPHQL_VALIDATION_FAILED",
  "BAD_REQUEST",
];

export const isExposedError = (code: string): boolean => EXPOSED_ERROR_CODES.includes(code);

export interface ErrorDetails {
  code: string;
  message: string;
  errorId: string;
  stack?: string;
  path?: readonly (string | number)[];
  locations?: unknown;
}

interface ReportingDependencies {
  log: {
    info: (message: string, meta?: object) => unknown;
    warn: (message: string, meta?: object) => unknown;
    error: (message: string, meta?: object) => unknown;
  };
  capture: (error: unknown) => unknown;
  count: (name: string, attributes: Record<string, string>) => void;
}

const defaults: ReportingDependencies = {
  log: logger,
  capture: (error) => Sentry.captureException(error),
  count: countSecurityEvent,
};

// The root field the request asked for (a fixed set from the schema, so it is safe as a metric
// attribute); "unknown" when the error has no path.
const operationOf = (path: ErrorDetails["path"]): string =>
  typeof path?.[0] === "string" ? path[0] : "unknown";

export function reportGraphQLError(
  details: ErrorDetails,
  original: unknown,
  deps: ReportingDependencies = defaults,
): void {
  const { code, message, errorId, stack, path, locations } = details;
  const counted = () => deps.count("graphql.client_error", { code, operation: operationOf(path) });

  if (EXPECTED_CLIENT_ERROR_CODES.includes(code)) {
    deps.log.info(`[${code}] ${message}`, { errorId, path });
    counted();
    return;
  }
  if (NOTABLE_CLIENT_ERROR_CODES.includes(code)) {
    deps.log.warn(`[${code}] ${message}`, { errorId, path });
    counted();
    return;
  }

  deps.capture(original);
  deps.log.error(`[${code}] ${message}`, { errorId, stack, path, locations });
}

interface FormatOptions {
  isProduction?: boolean;
  deps?: ReportingDependencies;
  now?: () => number;
}

// The step the server runs for every failed request: report it, then decide what the caller sees.
export function formatGraphQLError(error: GraphQLError, options: FormatOptions = {}): GraphQLFormattedError {
  const isProduction = options.isProduction ?? process.env.NODE_ENV === "production";
  const code = (error.extensions?.code as string | undefined) || "INTERNAL_SERVER_ERROR";
  const originalError = error.originalError as any;
  const errorId: string = originalError?.errorId || `err_${(options.now ?? Date.now)()}`;

  reportGraphQLError(
    { code, message: error.message, errorId, stack: originalError?.stack, path: error.path, locations: error.locations },
    error,
    options.deps,
  );

  if (isProduction && !isExposedError(code)) {
    return { message: "Internal Server Error", extensions: { code: "INTERNAL_SERVER_ERROR", errorId } };
  }

  return {
    message: error.message,
    locations: error.locations,
    path: error.path,
    extensions: { ...error.extensions, errorId },
  };
}
