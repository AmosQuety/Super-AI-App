import "./support/testEnvironment";
import assert from "node:assert/strict";
import { EXPO_MAX_RECEIPTS, EXPO_RECEIPTS_URL, fetchExpoReceipts } from "../src/services/expoPushReceipts";
import { RECEIPT_WAIT_MS, checkPushReceipts } from "../src/services/pushReceiptCheck";
import { ReceiptDecision } from "../src/services/pushReceiptDecision";
import { PushNotificationService } from "../src/services/pushNotificationService";

const NOW = new Date("2027-01-02T12:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);

function fakeDb(rows: any[]) {
  const tokenUpdates: any[] = [];
  const db = {
    pushDeliveryEvent: {
      findMany: async ({ where }: any) =>
        rows.filter((r) => r.receiptStatus === where.receiptStatus && r.ticketId && r.createdAt <= where.createdAt.lte),
      updateMany: async ({ where, data }: any) => {
        const found = rows.filter((r) => r.id === where.id && r.receiptStatus === where.receiptStatus);
        found.forEach((r) => Object.assign(r, data));
        return { count: found.length };
      },
    },
    mobilePushToken: { updateMany: async (args: any) => { tokenUpdates.push(args); return { count: 1 }; } },
  };
  return { db: db as any, tokenUpdates };
}

function fakeAlerts() {
  const errors: string[] = [];
  return { errors, alertPushCredentialsRejected: async (error: string) => void errors.push(error) };
}

const answering = (data: unknown, status = 200) =>
  (async () => new Response(JSON.stringify({ data }), { status })) as unknown as typeof fetch;

// Stands in for decideReceipt: the receipt's message says what the decision is.
function scripted(receipt: any): ReceiptDecision {
  const plain = { error: null, deactivateToken: false, alertCredentials: false };
  if (!receipt) return { status: "pending", ...plain };
  if (receipt.status === "ok") return { status: "delivered", ...plain };
  return { status: "failed", error: receipt.message, deactivateToken: receipt.message === "gone", alertCredentials: receipt.message === "key" };
}

const push = (id: string, age = RECEIPT_WAIT_MS) => ({
  id, ticketId: `ticket-${id}`, mobilePushTokenId: `phone-${id}`, receiptStatus: "pending", createdAt: ago(age),
});

async function receiptsAreSavedAndActedOn() {
  const rows = [push("a"), push("b"), push("c"), push("d"), push("e"), push("young", RECEIPT_WAIT_MS - 1)];
  const { db, tokenUpdates } = fakeDb(rows);
  const alerts = fakeAlerts();
  const settled = await checkPushReceipts(db, alerts, {
    now: NOW,
    decide: scripted,
    expo: { accessToken: null, fetchImpl: answering({
      "ticket-a": { status: "ok" },
      "ticket-b": { status: "error", message: "gone" },
      "ticket-c": { status: "error", message: "key" },
      "ticket-d": { status: "error", message: "key" },
    }) },
  });
  assert.equal(settled, 4);
  assert.deepEqual(rows.map((r) => r.receiptStatus), ["delivered", "failed", "failed", "failed", "pending", "pending"]);
  assert.equal(tokenUpdates.length, 3, "only failures touch the phone's row");
  assert.equal(tokenUpdates[0].data.isActive, false);
  assert.deepEqual(
    tokenUpdates[0].where.OR,
    [{ registeredAt: null }, { registeredAt: { lte: rows[1].createdAt } }],
    "a phone registered again after the message keeps its notifications",
  );
  assert.ok(!("isActive" in tokenUpdates[1].data), "a bad key must not turn phones off");
  assert.deepEqual(alerts.errors, ["key"], "one alert per run, not one per phone");
}

async function aStopWhileSavingDoesNotLoseTheAlert() {
  const { db } = fakeDb([push("a")]);
  db.pushDeliveryEvent.updateMany = async () => { throw new Error("connection lost"); };
  const alerts = fakeAlerts();
  const expo = { accessToken: null, fetchImpl: answering({ "ticket-a": { status: "error", message: "key" } }) };
  assert.equal(await checkPushReceipts(db, alerts, { now: NOW, decide: scripted, expo }), null);
  assert.deepEqual(alerts.errors, ["key"]);
}

async function anExpoOutageLeavesEverythingPending() {
  const rows = [push("a")];
  const { db } = fakeDb(rows);
  const alerts = fakeAlerts();
  const result = await checkPushReceipts(db, alerts, { now: NOW, decide: scripted, expo: { fetchImpl: answering({}, 503) } });
  assert.equal(result, null);
  assert.equal(rows[0].receiptStatus, "pending");
  assert.deepEqual(alerts.errors, []);
}

async function theRequestFollowsExposRules() {
  let call: any;
  const fetchImpl = (async (url: string, init: any) => {
    call = { url, body: JSON.parse(init.body), auth: init.headers.authorization };
    return new Response(JSON.stringify({ data: { t1: { status: "ok" } } }));
  }) as unknown as typeof fetch;
  const receipts = await fetchExpoReceipts(["t1", "t2"], { fetchImpl, accessToken: "secret" });
  assert.deepEqual(call, { url: EXPO_RECEIPTS_URL, body: { ids: ["t1", "t2"] }, auth: "Bearer secret" });
  assert.equal(receipts.has("t2"), false);
  call = null;
  await fetchExpoReceipts([], { fetchImpl });
  assert.equal(call, null, "nothing to ask, no request");
  await assert.rejects(fetchExpoReceipts(Array(EXPO_MAX_RECEIPTS + 1).fill("t"), { fetchImpl }), /at most/);
  await assert.rejects(fetchExpoReceipts(["t1"], { fetchImpl: answering(undefined) }), /no data/);
}

async function aFailedReceiptCountsAsFailedOnce() {
  const events = [
    { eventType: "sent", deliveryClass: "success", receiptStatus: "delivered" },
    { eventType: "sent", deliveryClass: "success", receiptStatus: "failed", receiptError: "InvalidCredentials" },
    { eventType: "sent", deliveryClass: "success", receiptStatus: "failed", receiptError: "MessageRateExceeded" },
    { eventType: "sent", deliveryClass: "success", receiptStatus: null },
    { eventType: "sent", deliveryClass: "success", receiptStatus: "pending" },
    { eventType: "sent", deliveryClass: "success", receiptStatus: "unknown" },
    { eventType: "failed", deliveryClass: "transient", receiptStatus: null },
  ];
  const service = new PushNotificationService({ pushDeliveryEvent: { findMany: async () => events } } as any);
  const metrics = await service.getDeliveryMetrics(60);
  assert.equal(metrics.sent, 2);
  assert.equal(metrics.unconfirmed, 2);
  assert.equal(metrics.failed, 3);
  assert.equal(metrics.transientFailures, 2);
  assert.equal(metrics.permanentFailures, 1);
  assert.equal(metrics.failureRate, 0.6);
}

async function main() {
  await receiptsAreSavedAndActedOn();
  await aStopWhileSavingDoesNotLoseTheAlert();
  await anExpoOutageLeavesEverythingPending();
  await theRequestFollowsExposRules();
  await aFailedReceiptCountsAsFailedOnce();
  console.log("pushReceiptCheck tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
