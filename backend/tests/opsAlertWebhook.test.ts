import "./support/testEnvironment";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { OpsAlertingService } from "../src/services/opsAlertingService";
import { logger } from "../src/utils/logger";

const SECRET_URL = "https://hooks.example.test/services/SECRET";
const alerts = new OpsAlertingService({} as PrismaClient);
const warnings: unknown[] = [];
const bodies: Array<Record<string, unknown>> = [];

let now = Date.now();
Date.now = () => now;
const passSeconds = (seconds: number) => {
  now += seconds * 1000;
};

logger.error = (() => logger) as typeof logger.error;
logger.warn = ((...args: unknown[]) => {
  warnings.push(args);
  return logger;
}) as unknown as typeof logger.warn;

function answerWith(answer: () => Response): void {
  globalThis.fetch = (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return new Promise((resolve) => {
      resolve(answer());
    });
  };
}

async function run(): Promise<void> {
  process.env.OPS_ALERT_WEBHOOK_URL = SECRET_URL;
  const raise = () => alerts.alertPushCredentialsRejected("InvalidCredentials");

  answerWith(() => new Response("invalid_payload", { status: 400 }));
  await raise();
  assert.equal(warnings.length, 1, "a refusal from the webhook is logged");
  assert.match(JSON.stringify(warnings), /HTTP 400/);

  passSeconds(59);
  await raise();
  assert.equal(bodies.length, 1, "within a minute of a refusal nothing is sent");

  passSeconds(1);
  answerWith(() => {
    throw new TypeError(`Failed to parse URL from ${SECRET_URL}`);
  });
  await raise();
  assert.equal(bodies.length, 2, "a minute after a refusal the next alert is sent");
  assert.equal(warnings.length, 2, "a connection error is logged");
  assert.ok(!JSON.stringify(warnings).includes("SECRET"), "the webhook URL is never logged");

  passSeconds(60);
  answerWith(() => new Response("ok"));
  await Promise.all([raise(), raise(), raise()]);
  assert.equal(bodies.length, 3, "failures arriving together send one alert");
  passSeconds(599);
  await raise();
  assert.equal(bodies.length, 3, "after a delivered alert the full cooldown applies");
  passSeconds(1);
  await raise();
  assert.equal(bodies.length, 4, "after the cooldown the alert is sent again");

  const sent = bodies[2];
  assert.match(String(sent.text), /^\[push-credentials-rejected\] Mobile push credentials were refused.*\nerror: InvalidCredentials$/);
  assert.equal(sent.alertKey, "push-credentials-rejected");
  assert.equal(sent.error, "InvalidCredentials", "the separate fields are kept");
  console.log("opsAlertWebhook tests passed");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
