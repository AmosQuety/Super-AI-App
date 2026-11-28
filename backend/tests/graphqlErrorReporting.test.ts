import assert from "node:assert/strict";
import { GraphQLError } from "graphql";
import {
  EXPECTED_CLIENT_ERROR_CODES,
  NOTABLE_CLIENT_ERROR_CODES,
  formatGraphQLError,
  isExposedError,
  reportGraphQLError,
} from "../src/utils/graphqlErrors";

function makeDeps() {
  const calls = { info: [] as any[], warn: [] as any[], error: [] as any[], captured: [] as unknown[], counted: [] as any[] };
  return {
    calls,
    deps: {
      log: {
        info: (message: string, meta?: object) => void calls.info.push({ message, meta }),
        warn: (message: string, meta?: object) => void calls.warn.push({ message, meta }),
        error: (message: string, meta?: object) => void calls.error.push({ message, meta }),
      },
      capture: (error: unknown) => void calls.captured.push(error),
      count: (name: string, attributes: Record<string, string>) => void calls.counted.push({ name, attributes }),
    },
  };
}

const report = (code: string, deps: any, path: readonly (string | number)[] | undefined = ["myTasks"]) =>
  reportGraphQLError(
    { code, message: "something happened", errorId: "err_1", stack: "Error: x\n at y", path, locations: [] },
    new Error("original"),
    deps,
  );

function everydayRefusalsAreQuietAndCountedPerOperation() {
  assert.deepEqual([...EXPECTED_CLIENT_ERROR_CODES].sort(), ["BAD_USER_INPUT", "TOO_MANY_REQUESTS", "UNAUTHENTICATED"]);
  for (const code of EXPECTED_CLIENT_ERROR_CODES) {
    const { calls, deps } = makeDeps();
    report(code, deps);
    assert.equal(calls.error.length, 0, `${code} is not an error`);
    assert.equal(calls.warn.length, 0);
    assert.equal(calls.captured.length, 0, `${code} is not sent to Sentry`);
    assert.equal(calls.info.length, 1);
    assert.equal(calls.info[0].message, `[${code}] something happened`);
    assert.equal(calls.info[0].meta.stack, undefined);
    assert.deepEqual(calls.counted, [{ name: "graphql.client_error", attributes: { code, operation: "myTasks" } }]);
  }
}

function aRefusalWithNoFieldPathIsCountedAsUnknownNotDropped() {
  const { calls, deps } = makeDeps();
  reportGraphQLError({ code: "UNAUTHENTICATED", message: "m", errorId: "e" }, new Error("o"), deps);
  assert.deepEqual(calls.counted[0].attributes, { code: "UNAUTHENTICATED", operation: "unknown" });
}

function forbiddenStaysVisibleBecauseItIsWhatProbingForOtherPeoplesDataLooksLike() {
  assert.deepEqual(NOTABLE_CLIENT_ERROR_CODES, ["FORBIDDEN"]);
  const { calls, deps } = makeDeps();
  report("FORBIDDEN", deps, ["updateUser"]);
  assert.equal(calls.warn.length, 1, "a warning reaches the production logs");
  assert.equal(calls.warn[0].message, "[FORBIDDEN] something happened");
  assert.equal(calls.error.length, 0);
  assert.deepEqual(calls.counted, [{ name: "graphql.client_error", attributes: { code: "FORBIDDEN", operation: "updateUser" } }]);
}

function everythingElseStaysLoud() {
  for (const code of ["INTERNAL_SERVER_ERROR", "GRAPHQL_VALIDATION_FAILED", "BAD_REQUEST", "SOMETHING_NEW"]) {
    const { calls, deps } = makeDeps();
    report(code, deps);
    assert.equal(calls.error.length, 1, `${code} is an error`);
    assert.equal(calls.error[0].meta.stack, "Error: x\n at y");
    assert.equal(calls.error[0].meta.errorId, "err_1");
    assert.equal(calls.captured.length, 1);
    assert.equal(calls.counted.length, 0);
    assert.equal(calls.info.length + calls.warn.length, 0);
  }
}

function theUsersSeeTheRealMessageForEveryRefusalTheyCanActOn() {
  for (const code of ["UNAUTHENTICATED", "BAD_USER_INPUT", "FORBIDDEN", "TOO_MANY_REQUESTS", "GRAPHQL_VALIDATION_FAILED", "BAD_REQUEST"]) {
    assert.equal(isExposedError(code), true, code);
  }
  assert.equal(isExposedError("INTERNAL_SERVER_ERROR"), false);
  assert.equal(isExposedError("SOMETHING_NEW"), false);
}

// The whole step the server runs for every failed request, not just the reporting inside it.
function theFormattingStepReportsAndShapesTheAnswer() {
  const original = Object.assign(new Error("db password is hunter2"), { errorId: "err_known" });
  const secretFailure = new GraphQLError("db password is hunter2", { path: ["chats"], originalError: original });
  const refusal = new GraphQLError("You must be logged in", { path: ["myTasks"], extensions: { code: "UNAUTHENTICATED" } });

  const { calls, deps } = makeDeps();
  const options = (isProduction: boolean) => ({ isProduction, deps, now: () => 1234 });

  const hidden = formatGraphQLError(secretFailure, options(true));
  assert.equal(hidden.message, "Internal Server Error", "an unexpected error is hidden in production");
  assert.deepEqual(hidden.extensions, { code: "INTERNAL_SERVER_ERROR", errorId: "err_known" });
  assert.equal(calls.error.length, 1, "and it was logged");

  const shown = formatGraphQLError(refusal, options(true));
  assert.equal(shown.message, "You must be logged in");
  assert.equal(shown.extensions?.code, "UNAUTHENTICATED");
  assert.equal(shown.extensions?.errorId, "err_1234", "an error with no id gets one from the clock");
  assert.deepEqual(shown.path, ["myTasks"]);
  assert.equal(calls.counted.length, 1, "the refusal was counted");

  const development = formatGraphQLError(secretFailure, options(false));
  assert.equal(development.message, "db password is hunter2", "outside production the real message is shown");
}

everydayRefusalsAreQuietAndCountedPerOperation();
aRefusalWithNoFieldPathIsCountedAsUnknownNotDropped();
forbiddenStaysVisibleBecauseItIsWhatProbingForOtherPeoplesDataLooksLike();
everythingElseStaysLoud();
theUsersSeeTheRealMessageForEveryRefusalTheyCanActOn();
theFormattingStepReportsAndShapesTheAnswer();
console.log("graphqlErrorReporting tests passed");
