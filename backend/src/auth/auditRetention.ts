import { PrismaClient } from "@prisma/client";
import { logger } from "../utils/logger";

// How long security audit rows (sign-in failures, password and email changes, session endings) are
// kept. A decision of the owner, 2026-11-01: 30 days. Rows older than this are deleted for good, so
// anything that must be investigated later has to be copied out within the window.
export const AUDIT_RETENTION_DAYS = 30;

const DAY_MS = 86_400_000;
const FIRST_RUN_DELAY_MS = 60_000;
const RUN_EVERY_MS = 6 * 3_600_000;

type AuditStore = Pick<PrismaClient, "securityAuditLog">;

export function auditRetentionCutoff(now: Date): Date {
  return new Date(now.getTime() - AUDIT_RETENTION_DAYS * DAY_MS);
}

// Returns how many rows were deleted, or null when the database failed. A failure is logged and
// never stops the server; the next run tries again.
export async function purgeExpiredAuditLogs(db: AuditStore, now: Date = new Date()): Promise<number | null> {
  try {
    const { count } = await db.securityAuditLog.deleteMany({
      where: { createdAt: { lt: auditRetentionCutoff(now) } },
    });
    if (count > 0) logger.info("[audit] deleted audit rows past retention", { count, days: AUDIT_RETENTION_DAYS });
    return count;
  } catch (error: any) {
    logger.error("[audit] could not delete audit rows past retention", { message: error.message });
    return null;
  }
}

// Runs once shortly after start (the free host sleeps when idle, so a long first delay might never
// arrive) and then every few hours. The timers do not keep the process alive. Returns a stop function.
export function startAuditRetention(
  db: AuditStore,
  options: { firstRunDelayMs?: number; intervalMs?: number } = {},
): () => void {
  const firstRunDelayMs = options.firstRunDelayMs ?? FIRST_RUN_DELAY_MS;
  const intervalMs = options.intervalMs ?? RUN_EVERY_MS;
  if (!(firstRunDelayMs >= 0)) throw new Error(`first run delay must not be negative, got ${firstRunDelayMs}`);
  if (!(intervalMs > 0)) throw new Error(`interval must be positive, got ${intervalMs}`);

  let interval: NodeJS.Timeout | undefined;
  const first = setTimeout(() => {
    void purgeExpiredAuditLogs(db);
    interval = setInterval(() => void purgeExpiredAuditLogs(db), intervalMs);
    interval.unref();
  }, firstRunDelayMs);
  first.unref();

  return () => {
    clearTimeout(first);
    if (interval) clearInterval(interval);
  };
}
