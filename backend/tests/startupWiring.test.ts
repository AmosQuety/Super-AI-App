import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

// The behaviour behind each of these lines is tested on its own, but a test of a function cannot
// notice that the server stopped calling it. This keeps the server's start-up and shutdown in step
// with what the rest of the tests assume. It reads the source, so it is deliberately blunt.
const index = readFileSync(path.resolve(__dirname, "../src/index.ts"), "utf8");

const REQUIRED: Array<[string, string]> = [
  ["parseTrustProxyHops(process.env.TRUST_PROXY_HOPS)", "the proxy count must be applied, or every caller looks like the proxy"],
  ["trustProxyWarning(process.env)", "a production server without the proxy count must say so at start-up"],
  ["createForwardingDiagnostic(process.env.FORWARDING_DIAGNOSTIC)", "the switchable forwarding diagnostic"],
  ["formatGraphQLError(error)", "every failed request must go through the error policy"],
  ["resolveAddress: (request: any) => addressFromRequest(app, request)", "WebSocket callers must be identified like HTTP callers"],
  ["startAuditRetention(prisma)", "audit rows past their retention are never deleted otherwise"],
  ["stopAuditRetention?.()", "the retention job must stop with the server"],
  ["startPushReceiptCheck(prisma)", "a refused Firebase key goes unnoticed otherwise"],
  ["stopPushReceiptCheck?.()", "the receipt check must stop with the server"],
  ["startMetricSummary()", "security counts only reach the logs through the summary line"],
  ["stopMetricSummary?.()", "the summary must flush its last counts at shutdown"],
];

for (const [snippet, why] of REQUIRED) {
  assert.ok(index.includes(snippet), `src/index.ts no longer contains \`${snippet}\`: ${why}`);
}
console.log(`startupWiring tests passed (${REQUIRED.length} lines checked)`);
