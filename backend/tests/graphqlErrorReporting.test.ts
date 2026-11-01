import assert from "node:assert/strict";
import {
  EXPECTED_CLIENT_ERROR_CODES,
  isExposedError,
  reportGraphQLError,
} from "../src/utils/graphqlErrors";

function makeDeps() {
  const calls = { info: [] as any[], error: [] as any[], captured: [] as unknown[], counted: [] as any[] };
  return {
    calls,
    deps: {
      log: {
        info: (message: string, meta?: object) => void calls.info.push({ message, meta }),
        error: (message: string, meta?: object) => void calls.error.push({ message, meta }),
      },
      capture: (error: unknown) => void calls.captured.push(error),
      count: (name: string, attributes: Record<string, string>) => void calls.counted.push({ name, attributes }),
    },
  };
}

const report = (code: string, deps: any) =>
  reportGraphQLError(
    { code, message: "something happened", errorId: "err_1", stack: "Error: x\n at y", path: ["myTasks"], locations: [] },
    new Error("original"),
    deps,
  );

function expectedClientErrorsAreQuietAndCounted() {
  for (const code of EXPECTED_CLIENT_ERROR_CODES) {
    const { calls, deps } = makeDeps();
    report(code, deps);
    assert.equal(calls.error.length, 0, `${code} is not logged as an error`);
    assert.equal(calls.captured.length, 0, `${code} is not sent to Sentry`);
    assert.equal(calls.info.length, 1);
    assert.equal(calls.info[0].message, `[${code}] something happened`);
    assert.equal(calls.info[0].meta.stack, undefined, "no stack for a refusal the caller caused");
    assert.deepEqual(calls.counted, [{ name: "graphql.client_error", attributes: { code } }]);
  }
}

function everythingElseStaysLoud() {
  for (const code of ["INTERNAL_SERVER_ERROR", "GRAPHQL_VALIDATION_FAILED", "BAD_REQUEST", "SOMETHING_NEW"]) {
    const { calls, deps } = makeDeps();
    report(code, deps);
    assert.equal(calls.error.length, 1, `${code} is an error`);
    assert.equal(calls.error[0].meta.stack, "Error: x\n at y");
    assert.equal(calls.error[0].meta.errorId, "err_1");
    assert.equal(calls.captured.length, 1, `${code} goes to Sentry`);
    assert.equal(calls.counted.length, 0);
    assert.equal(calls.info.length, 0);
  }
}

function aValidationFailureStaysLoudBecauseItMeansAClientBug() {
  const { calls, deps } = makeDeps();
  report("GRAPHQL_VALIDATION_FAILED", deps);
  assert.equal(calls.error.length, 1, "this is how the wrong GetTask query was found");
}

function theUsersSeeTheRealMessageForEveryRefusalTheyCanActOn() {
  for (const code of ["UNAUTHENTICATED", "BAD_USER_INPUT", "FORBIDDEN", "TOO_MANY_REQUESTS", "GRAPHQL_VALIDATION_FAILED", "BAD_REQUEST"]) {
    assert.equal(isExposedError(code), true, code);
  }
  assert.equal(isExposedError("INTERNAL_SERVER_ERROR"), false);
  assert.equal(isExposedError("SOMETHING_NEW"), false);
}

expectedClientErrorsAreQuietAndCounted();
everythingElseStaysLoud();
aValidationFailureStaysLoudBecauseItMeansAClientBug();
theUsersSeeTheRealMessageForEveryRefusalTheyCanActOn();
console.log("graphqlErrorReporting tests passed");
