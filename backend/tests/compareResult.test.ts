import assert from "node:assert/strict";
import { withSimilarityScore } from "../src/services/compareResult";

// What the engine sends today: confidence, no similarity_score.
assert.equal(withSimilarityScore({ verified: true, distance: 0.21, threshold: 0.3, confidence: 72.4 })?.similarity_score, 72);
// A fraction is read as a share of 100.
assert.equal(withSimilarityScore({ confidence: 0.655 })?.similarity_score, 66);
// An engine that already sends similarity_score is left alone.
assert.equal(withSimilarityScore({ similarity_score: 81.5, confidence: 10 })?.similarity_score, 81.5);
// Nothing to work from: unchanged, and no crash on empty data.
assert.equal(withSimilarityScore({ verified: false })?.similarity_score, undefined);
assert.equal(withSimilarityScore(null), null);
// Out-of-range values are kept between 0 and 100.
assert.equal(withSimilarityScore({ confidence: 140 })?.similarity_score, 100);

console.log("compareResult tests passed");
