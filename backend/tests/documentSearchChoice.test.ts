import assert from "node:assert/strict";
import { shouldSearchDocuments } from "../src/services/ai/documentSearchChoice";

const message = "What does my lease say about pets?";

// Every document switched off: no search at all, not a search across all documents.
assert.equal(shouldSearchDocuments({ useDocuments: false, hasFileAttachment: false, message }), false);
// Older clients that do not send the flag keep the earlier behaviour.
assert.equal(shouldSearchDocuments({ hasFileAttachment: false, message }), true);
assert.equal(shouldSearchDocuments({ useDocuments: null, hasFileAttachment: false, message }), true);
assert.equal(shouldSearchDocuments({ useDocuments: true, hasFileAttachment: false, message }), true);
// An attached file or a very short message is never searched, as before.
assert.equal(shouldSearchDocuments({ useDocuments: true, hasFileAttachment: true, message }), false);
assert.equal(shouldSearchDocuments({ useDocuments: true, hasFileAttachment: false, message: "hi" }), false);

console.log("documentSearchChoice tests passed");
