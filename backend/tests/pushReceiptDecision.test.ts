import "./support/testEnvironment";
import assert from "node:assert/strict";
import { RECEIPT_LIFETIME_MS, decideReceipt } from "../src/services/pushReceiptDecision";

const AGE = 20 * 60_000;
const quiet = { deactivateToken: false, alertCredentials: false };
const failure = (error?: string) => ({ status: "error", message: "no", ...(error ? { details: { error } } : {}) });

const CASES: Array<[string, ReturnType<typeof decideReceipt>, ReturnType<typeof decideReceipt>]> = [];
function expectDecision(name: string, run: () => ReturnType<typeof decideReceipt>, expected: ReturnType<typeof decideReceipt>) {
  CASES.push([name, run(), expected]);
}

expectDecision("no receipt yet is checked again", () => decideReceipt(undefined, AGE), { status: "pending", error: null, ...quiet });
expectDecision("no receipt just before 24 hours is still pending", () => decideReceipt(undefined, RECEIPT_LIFETIME_MS - 1), { status: "pending", error: null, ...quiet });
expectDecision("no receipt after 24 hours is unknown, never delivered", () => decideReceipt(undefined, RECEIPT_LIFETIME_MS), { status: "unknown", error: null, ...quiet });
expectDecision("ok is delivered", () => decideReceipt({ status: "ok" }, AGE), { status: "delivered", error: null, ...quiet });
expectDecision("an old receipt still counts", () => decideReceipt({ status: "ok" }, RECEIPT_LIFETIME_MS * 2), { status: "delivered", error: null, ...quiet });
expectDecision("an uninstalled app turns its token off", () => decideReceipt(failure("DeviceNotRegistered"), AGE), { status: "failed", error: "DeviceNotRegistered", deactivateToken: true, alertCredentials: false });
expectDecision("a refused key raises the alert and keeps the token", () => decideReceipt(failure("InvalidCredentials"), AGE), { status: "failed", error: "InvalidCredentials", deactivateToken: false, alertCredentials: true });
expectDecision("a key of another project raises the alert", () => decideReceipt(failure("MismatchSenderId"), AGE), { status: "failed", error: "MismatchSenderId", deactivateToken: false, alertCredentials: true });
expectDecision("another error only fails", () => decideReceipt(failure("MessageTooBig"), AGE), { status: "failed", error: "MessageTooBig", ...quiet });
expectDecision("an error without a code still fails", () => decideReceipt(failure(), AGE), { status: "failed", error: "UnknownError", ...quiet });
expectDecision("a receipt without a status is not delivered", () => decideReceipt({}, AGE), { status: "failed", error: "UnknownError", ...quiet });

for (const [name, actual, expected] of CASES) assert.deepEqual(actual, expected, name);
console.log(`pushReceiptDecision tests passed (${CASES.length} cases)`);
