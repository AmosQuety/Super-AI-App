import assert from "node:assert/strict";
import { faceEngineMessage } from "../src/services/faceEngineMessage";

const engine500 = { response: { status: 500, data: { success: false, error: "An internal service processing error occurred." } } };

// The engine's generic 500 becomes advice, never the internal wording.
const saved = faceEngineMessage(engine500);
assert.match(saved, /could not be saved/);
assert.match(saved, /one face/);
assert.doesNotMatch(saved, /internal/i);
assert.match(faceEngineMessage(engine500, "check"), /could not be checked/);

// A clear 4xx answer about the photo is passed on.
assert.equal(
  faceEngineMessage({ response: { status: 400, data: { error: "No face was found in the photo." } } }),
  "No face was found in the photo."
);
// The engine being down, slow, or refusing the service key.
assert.match(faceEngineMessage({ code: "ECONNREFUSED" }), /not available/);
assert.match(faceEngineMessage({ code: "ECONNABORTED" }), /took too long/);
assert.match(faceEngineMessage({ response: { status: 403, data: { detail: "Invalid Service Key" } } }), /could not be reached/);
assert.match(faceEngineMessage({ response: { status: 413 } }), /too large/);
// No details at all.
assert.match(faceEngineMessage(undefined), /could not be saved/);

console.log("faceEngineMessage tests passed");
