import "./support/testEnvironment";
import assert from "node:assert/strict";
import {
  EXPO_MAX_BATCH,
  EXPO_PUSH_URL,
  buildExpoMessages,
  isExpoPushToken,
  readExpoTickets,
  sendExpoPush,
} from "../src/services/expoPushService";
import { PushNotificationService } from "../src/services/pushNotificationService";

const TOKEN_A = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]";
const TOKEN_B = "ExpoPushToken[bbbbbbbbbbbbbbbbbbbbbb]";

function onlyExpoTokensAreAccepted() {
  assert.equal(isExpoPushToken(TOKEN_A), true);
  assert.equal(isExpoPushToken(TOKEN_B), true);
  assert.equal(isExpoPushToken("ExponentPushToken[]"), false, "empty token");
  assert.equal(isExpoPushToken("ExponentPushToken[has space]"), false);
  assert.equal(isExpoPushToken("fcm-raw-device-token"), false, "raw FCM tokens are not Expo tokens");
  assert.equal(isExpoPushToken(`ExponentPushToken[${"x".repeat(300)}]`), false, "too long");
  assert.equal(isExpoPushToken(undefined), false);
}

function messagesUseTheTaskChannel() {
  const [message] = buildExpoMessages([TOKEN_A], { title: "T", body: "B", data: { taskId: "t1" } });
  assert.deepEqual(message, {
    to: TOKEN_A,
    title: "T",
    body: "B",
    data: { taskId: "t1" },
    sound: "default",
    priority: "high",
    channelId: "tasks",
  });
}

function ticketsAreReadInOrder() {
  const outcomes = readExpoTickets([TOKEN_A, TOKEN_B, "ExpoPushToken[c]", "ExpoPushToken[d]"], {
    data: [
      { status: "ok", id: "ticket-1" },
      { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } },
      { status: "error", message: "slow down", details: { error: "MessageRateExceeded" } },
    ],
  });
  assert.deepEqual(outcomes[0], { token: TOKEN_A, status: "sent", ticketId: "ticket-1" });
  assert.equal(outcomes[1].status, "unregistered");
  assert.equal(outcomes[2].status, "failed");
  assert.equal((outcomes[2] as any).transient, true, "a rate limit passes");
  assert.equal(outcomes[3].status, "failed", "a missing ticket is not counted as sent");
}

async function sendingBatchesBy100AndSendsTheAccessToken() {
  const calls: { url: string; init: any }[] = [];
  const fetchImpl = (async (url: string, init: any) => {
    calls.push({ url, init });
    const batch = JSON.parse(init.body);
    return new Response(JSON.stringify({ data: batch.map((_: unknown, i: number) => ({ status: "ok", id: `t${i}` })) }));
  }) as unknown as typeof fetch;

  const tokens = Array.from({ length: EXPO_MAX_BATCH + 5 }, (_, i) => `ExpoPushToken[n${i}]`);
  const outcomes = await sendExpoPush(buildExpoMessages(tokens, { title: "T", body: "B", data: {} }), {
    fetchImpl,
    accessToken: "secret-token",
  });

  assert.equal(calls.length, 2, "105 messages need two requests");
  assert.equal(calls[0].url, EXPO_PUSH_URL);
  assert.equal(JSON.parse(calls[0].init.body).length, EXPO_MAX_BATCH);
  assert.equal(JSON.parse(calls[1].init.body).length, 5);
  assert.equal(calls[0].init.headers.authorization, "Bearer secret-token");
  assert.equal(outcomes.length, tokens.length);
  assert.ok(outcomes.every((outcome) => outcome.status === "sent"));
}

async function anHttpFailureFailsTheWholeBatch() {
  const fetchImpl = (async () => new Response("busy", { status: 503 })) as unknown as typeof fetch;
  const outcomes = await sendExpoPush(buildExpoMessages([TOKEN_A, TOKEN_B], { title: "T", body: "B", data: {} }), {
    fetchImpl,
    accessToken: null,
  });
  assert.equal(outcomes.length, 2);
  assert.ok(outcomes.every((outcome) => outcome.status === "failed" && outcome.transient));

  const throwing = (async () => {
    throw new Error("network down");
  }) as unknown as typeof fetch;
  const thrown = await sendExpoPush(buildExpoMessages([TOKEN_A], { title: "T", body: "B", data: {} }), {
    fetchImpl: throwing,
    accessToken: null,
  });
  assert.equal(thrown[0].status, "failed");
}

// A fake Prisma with just what the push service uses.
function fakePrisma(tokens: { id: string; token: string; userId: string; isActive: boolean }[]) {
  const updates: { id: string; data: any }[] = [];
  const events: any[] = [];
  const upserts: any[] = [];
  const prisma = {
    task: {
      findUnique: async () => ({ userId: "user-1", metadata: JSON.stringify({ chatId: "chat-9" }) }),
    },
    mobilePushToken: {
      findMany: async ({ where }: any) =>
        tokens.filter((row) => row.userId === where.userId && row.isActive).map(({ id, token }) => ({ id, token })),
      findFirst: async ({ where }: any) =>
        tokens.find((row) => row.userId === where.userId && row.token === where.token) ?? null,
      update: async ({ where, data }: any) => {
        updates.push({ id: where.id, data });
        return { id: where.id, ...data };
      },
      upsert: async (args: any) => {
        upserts.push(args);
        return { id: "new", ...args.create };
      },
    },
    pushSubscription: { findMany: async () => [] },
    pushDeliveryEvent: {
      count: async () => events.filter((event) => event.eventType === "failed").length,
      create: async ({ data }: any) => {
        events.push(data);
        return data;
      },
    },
  };
  return { prisma, updates, events, upserts };
}

async function mobilePushWorksWithoutVapidAndCleansUpDeadTokens() {
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  delete process.env.VAPID_SUBJECT;

  const { prisma, updates, events } = fakePrisma([
    { id: "m1", token: TOKEN_A, userId: "user-1", isActive: true },
    { id: "m2", token: TOKEN_B, userId: "user-1", isActive: true },
  ]);
  let sentBody: any[] = [];
  const fetchImpl = (async (_url: string, init: any) => {
    sentBody = JSON.parse(init.body);
    return new Response(
      JSON.stringify({
        data: [
          { status: "ok", id: "ticket-1" },
          { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } },
        ],
      }),
    );
  }) as unknown as typeof fetch;

  const service = new PushNotificationService(prisma as any, { fetchImpl, accessToken: null });
  const result: any = await service.notifyTaskEvent({
    taskId: "task-1",
    userId: "user-1",
    feature: "chat_response",
    status: "completed",
  });

  assert.equal(sentBody.length, 2, "both phones are sent the notification");
  assert.equal(sentBody[0].title, "Chat is ready");
  assert.deepEqual(sentBody[0].data, {
    taskId: "task-1",
    feature: "chat_response",
    status: "completed",
    chatId: "chat-9",
  });
  assert.deepEqual(result.mobile, { sent: 1, failed: 1, transientFailed: 0, cleanedUp: 1 });
  assert.equal(result.sent, 0, "browser push is off without VAPID keys");

  const deactivated = updates.find((update) => update.id === "m2");
  assert.equal(deactivated?.data.isActive, false, "an uninstalled app's token is turned off");
  const kept = updates.find((update) => update.id === "m1");
  assert.ok(kept?.data.lastSuccessAt instanceof Date);

  assert.equal(events.length, 2);
  assert.ok(events.every((event) => JSON.parse(event.metadata).channel === "expo"));
  assert.ok(
    events.every((event) => event.endpointHash && !String(event.endpointHash).includes("Token")),
    "the token itself is not stored in delivery events",
  );
}

async function runningTasksSendNothing() {
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    return new Response("{}");
  }) as unknown as typeof fetch;
  const { prisma } = fakePrisma([{ id: "m1", token: TOKEN_A, userId: "user-1", isActive: true }]);
  const service = new PushNotificationService(prisma as any, { fetchImpl, accessToken: null });
  await service.notifyTaskEvent({ taskId: "t", userId: "user-1", feature: "chat_response", status: "processing" });
  assert.equal(calls, 0);
}

async function registrationChecksTheToken() {
  const { prisma, upserts } = fakePrisma([]);
  const service = new PushNotificationService(prisma as any);

  await assert.rejects(
    service.registerMobileToken("user-1", { token: "not-a-token", platform: "android" }),
    /valid Expo push token/,
  );
  await assert.rejects(
    service.registerMobileToken("user-1", { token: TOKEN_A, platform: "windows" }),
    /android or ios/,
  );

  await service.registerMobileToken("user-1", { token: ` ${TOKEN_A} `, platform: "Android", deviceLabel: "Pixel 8" });
  assert.equal(upserts.length, 1);
  assert.deepEqual(upserts[0].where, { token: TOKEN_A });
  assert.equal(upserts[0].update.userId, "user-1", "a token moves to whoever signed in last on that phone");
  assert.equal(upserts[0].create.platform, "android");
  assert.ok(upserts[0].update.registeredAt instanceof Date, "registering again makes older receipts out of date");
}

async function unregisteringOnlyTouchesYourOwnToken() {
  const { prisma, updates } = fakePrisma([{ id: "m1", token: TOKEN_A, userId: "someone-else", isActive: true }]);
  const service = new PushNotificationService(prisma as any);
  const result = await service.unregisterMobileToken("user-1", TOKEN_A);
  assert.equal(result, null);
  assert.equal(updates.length, 0);
}

async function main() {
  onlyExpoTokensAreAccepted();
  messagesUseTheTaskChannel();
  ticketsAreReadInOrder();
  await sendingBatchesBy100AndSendsTheAccessToken();
  await anHttpFailureFailsTheWholeBatch();
  await mobilePushWorksWithoutVapidAndCleansUpDeadTokens();
  await runningTasksSendNothing();
  await registrationChecksTheToken();
  await unregisteringOnlyTouchesYourOwnToken();
  console.log("mobilePush tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
