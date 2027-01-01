import { PrismaClient } from "@prisma/client";
import { logger } from "../utils/logger";
import { EXPO_MAX_RECEIPTS, ExpoReceiptOptions, fetchExpoReceipts } from "./expoPushReceipts";
import { OpsAlertingService } from "./opsAlertingService";
import { ReceiptDecision, decideReceipt } from "./pushReceiptDecision";

const MINUTE_MS = 60_000;
// Expo recommends waiting this long before asking for a receipt.
export const RECEIPT_WAIT_MS = 15 * MINUTE_MS;
const FIRST_RUN_DELAY_MS = MINUTE_MS;
const RUN_EVERY_MS = 15 * MINUTE_MS;

type ReceiptStore = Pick<PrismaClient, "pushDeliveryEvent" | "mobilePushToken">;
type CredentialAlerts = Pick<OpsAlertingService, "alertPushCredentialsRejected">;

interface PendingPush {
  id: string;
  ticketId: string | null;
  mobilePushTokenId: string | null;
  createdAt: Date;
}

export interface ReceiptCheckOptions {
  now?: Date;
  expo?: ExpoReceiptOptions;
  decide?: typeof decideReceipt;
}

function findPendingPushes(db: ReceiptStore, now: Date): Promise<PendingPush[]> {
  return db.pushDeliveryEvent.findMany({
    where: {
      receiptStatus: "pending",
      ticketId: { not: null },
      createdAt: { lte: new Date(now.getTime() - RECEIPT_WAIT_MS) },
    },
    select: { id: true, ticketId: true, mobilePushTokenId: true, createdAt: true },
    orderBy: { createdAt: "asc" },
    take: EXPO_MAX_RECEIPTS,
  });
}

// The phone's row is updated before the event leaves "pending", so a crash in between only means
// the same, harmless update is made again on the next run.
async function saveDecision(db: ReceiptStore, push: PendingPush, decision: ReceiptDecision, now: Date) {
  if (decision.status === "failed" && push.mobilePushTokenId) {
    await db.mobilePushToken.updateMany({
      where: {
        id: push.mobilePushTokenId,
        // The app may have been reinstalled since; then the old receipt says nothing about it.
        ...(decision.deactivateToken
          ? { OR: [{ registeredAt: null }, { registeredAt: { lte: push.createdAt } }] }
          : {}),
      },
      data: {
        ...(decision.deactivateToken ? { isActive: false } : {}),
        lastFailureAt: now,
        lastFailureReason: decision.error,
      },
    });
  }
  await db.pushDeliveryEvent.updateMany({
    where: { id: push.id, receiptStatus: "pending" },
    data: { receiptStatus: decision.status, receiptError: decision.error, receiptCheckedAt: now },
  });
}

// Returns how many pushes got a final answer, or null when the check failed. A failure is logged
// and never stops the server; the next run tries again.
export async function checkPushReceipts(
  db: ReceiptStore,
  alerts: CredentialAlerts,
  options: ReceiptCheckOptions = {},
): Promise<number | null> {
  const now = options.now ?? new Date();
  const decide = options.decide ?? decideReceipt;
  try {
    const pushes = await findPendingPushes(db, now);
    const receipts = await fetchExpoReceipts(pushes.map((push) => push.ticketId as string), options.expo);

    const settled = pushes
      .map((push) => ({
        push,
        decision: decide(receipts.get(push.ticketId as string), now.getTime() - push.createdAt.getTime()),
      }))
      .filter(({ decision }) => decision.status !== "pending");

    // Alert before saving: once a push is saved as failed it is never read again, so a stop in
    // between would lose the alert. The worst case this way is a repeated alert.
    const refused = settled.find(({ decision }) => decision.alertCredentials);
    if (refused) await alerts.alertPushCredentialsRejected(refused.decision.error ?? "UnknownError");

    for (const { push, decision } of settled) {
      await saveDecision(db, push, decision, now);
      if (decision.status === "failed") {
        logger.warn("[push] mobile notification was not delivered", { eventId: push.id, error: decision.error });
      }
    }
    return settled.length;
  } catch (error) {
    logger.error("[push] could not check delivery receipts", {
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

// Runs soon after start, because the free host sleeps when idle and must catch up before Expo
// deletes the receipts, and then regularly. The timers do not keep the process alive.
export function startPushReceiptCheck(
  db: PrismaClient,
  options: { firstRunDelayMs?: number; intervalMs?: number } = {},
): () => void {
  const alerts = new OpsAlertingService(db);
  let interval: NodeJS.Timeout | undefined;
  const first = setTimeout(() => {
    void checkPushReceipts(db, alerts);
    interval = setInterval(() => void checkPushReceipts(db, alerts), options.intervalMs ?? RUN_EVERY_MS);
    interval.unref();
  }, options.firstRunDelayMs ?? FIRST_RUN_DELAY_MS);
  first.unref();

  return () => {
    clearTimeout(first);
    if (interval) clearInterval(interval);
  };
}
