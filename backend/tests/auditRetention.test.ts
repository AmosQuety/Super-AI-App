import "./support/testEnvironment";
import assert from "node:assert/strict";
import {
  AUDIT_RETENTION_DAYS,
  auditRetentionCutoff,
  purgeExpiredAuditLogs,
  startAuditRetention,
} from "../src/auth/auditRetention";

const DAY = 86_400_000;
const NOW = new Date("2026-11-01T12:00:00.000Z");

// A stand-in for the table that understands the one filter the purge may use.
function fakeTable(ages: number[]) {
  let rows = ages.map((age, index) => ({ id: index, createdAt: new Date(NOW.getTime() - age) }));
  const filters: any[] = [];
  return {
    db: {
      securityAuditLog: {
        deleteMany: async ({ where }: any) => {
          filters.push(where);
          const cutoff: Date = where.createdAt.lt;
          const before = rows.length;
          rows = rows.filter((row) => row.createdAt >= cutoff);
          return { count: before - rows.length };
        },
      },
    } as any,
    survivors: () => rows.map((row) => row.id),
    filters,
  };
}

function theRetentionIsThirtyDays() {
  assert.equal(AUDIT_RETENTION_DAYS, 30);
  assert.equal(auditRetentionCutoff(NOW).getTime(), NOW.getTime() - 30 * DAY);
}

async function onlyRowsOlderThanThirtyDaysAreDeleted() {
  const table = fakeTable([
    1 * DAY,
    29 * DAY + 23 * 3_600_000,
    30 * DAY, // exactly at the boundary: kept
    30 * DAY + 1_000,
    90 * DAY,
  ]);
  const deleted = await purgeExpiredAuditLogs(table.db, NOW);
  assert.equal(deleted, 2);
  assert.deepEqual(table.survivors(), [0, 1, 2]);
  assert.equal(table.filters.length, 1);
  assert.deepEqual(Object.keys(table.filters[0]), ["createdAt"], "the filter is the age and nothing else");
}

async function aFailingDatabaseIsReportedWithoutCrashingTheServer() {
  const db = { securityAuditLog: { deleteMany: async () => { throw new Error("connection lost"); } } } as any;
  assert.equal(await purgeExpiredAuditLogs(db, NOW), null);
}

async function theJobRunsRepeatedlyAndCanBeStopped() {
  let runs = 0;
  const db = { securityAuditLog: { deleteMany: async () => (runs++, { count: 0 }) } } as any;
  const stop = startAuditRetention(db, { firstRunDelayMs: 10, intervalMs: 30 });
  await new Promise((resolve) => setTimeout(resolve, 150));
  stop();
  const afterStop = runs;
  assert.ok(afterStop >= 2, `ran ${afterStop} times`);
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(runs, afterStop, "nothing runs after stop");
}

function nonsenseTimingIsRefused() {
  const db = {} as any;
  assert.throws(() => startAuditRetention(db, { firstRunDelayMs: -1, intervalMs: 1000 }), /delay/);
  assert.throws(() => startAuditRetention(db, { firstRunDelayMs: 10, intervalMs: 0 }), /interval/);
}

async function main() {
  theRetentionIsThirtyDays();
  await onlyRowsOlderThanThirtyDaysAreDeleted();
  await aFailingDatabaseIsReportedWithoutCrashingTheServer();
  await theJobRunsRepeatedlyAndCanBeStopped();
  nonsenseTimingIsRefused();
  console.log("auditRetention tests passed");
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
