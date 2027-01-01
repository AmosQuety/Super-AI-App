import { PrismaClient } from "@prisma/client";
import { logger } from "../utils/logger";

// A failed webhook is tried again after this, not at once: each try can hold up notifications.
const WEBHOOK_RETRY_MS = 60_000;

const quietUntilByKey: Record<string, number> = {};

function getCutoff(windowMinutes: number): Date {
  return new Date(Date.now() - windowMinutes * 60 * 1000);
}

function parseJsonSafe(value?: string | null): Record<string, unknown> {
  if (!value) {
    return {};
  }
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return {};
  }
  return {};
}

type AlertPayload = { message: string } & Record<string, unknown>;

// Slack shows only the "text" field: the message first, then one line for each detail.
function buildAlertText(alertKey: string, { message, ...details }: AlertPayload): string {
  const lines = Object.entries(details).map(([name, value]) => `${name}: ${String(value)}`);
  return [`[${alertKey}] ${message}`, ...lines].join("\n");
}

// The webhook URL is a secret and fetch can repeat it in error messages, so only a code is logged.
function describeWebhookError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "UnknownError";
  }
  const { cause } = error as Error & { cause?: { code?: unknown } };
  return typeof cause?.code === "string" ? cause.code : error.name;
}

export class OpsAlertingService {
  constructor(private readonly prisma: PrismaClient) {}

  async checkPushFailureSpike(): Promise<void> {
    const windowMinutes = Number(process.env.ALERT_WINDOW_MINUTES ?? 15);
    const threshold = Number(process.env.ALERT_PUSH_FAILURE_SPIKE_THRESHOLD ?? 20);
    const cooldownMs = Number(process.env.ALERT_COOLDOWN_MS ?? 10 * 60 * 1000);
    const cutoff = getCutoff(windowMinutes);

    const prismaAny = this.prisma as any;
    const failures = await prismaAny.pushDeliveryEvent.count({
      where: {
        eventType: "failed",
        createdAt: { gte: cutoff },
      },
    });

    if (failures < threshold) {
      return;
    }

    await this.emitAlertWithCooldown("push-failure-spike", cooldownMs, {
      message: "Push failure spike detected",
      failures,
      windowMinutes,
      threshold,
    });
  }

  // No threshold: refused credentials stop every mobile notification, so the first one matters.
  async alertPushCredentialsRejected(error: string): Promise<void> {
    const cooldownMs = Number(process.env.ALERT_COOLDOWN_MS ?? 10 * 60 * 1000);
    await this.emitAlertWithCooldown("push-credentials-rejected", cooldownMs, {
      message: "Mobile push credentials were refused; check the FCM V1 (Android) and APNs (iOS) keys in the Expo project",
      error,
    });
  }

  async checkTaskFailureSpike(): Promise<void> {
    const windowMinutes = Number(process.env.ALERT_WINDOW_MINUTES ?? 15);
    const threshold = Number(process.env.ALERT_TASK_FAILURE_SPIKE_THRESHOLD ?? 15);
    const cooldownMs = Number(process.env.ALERT_COOLDOWN_MS ?? 10 * 60 * 1000);
    const cutoff = getCutoff(windowMinutes);

    const failures = await this.prisma.taskEvent.count({
      where: {
        eventType: "task.failed",
        createdAt: { gte: cutoff },
      },
    });

    if (failures < threshold) {
      return;
    }

    await this.emitAlertWithCooldown("task-failure-spike", cooldownMs, {
      message: "Task failure spike detected",
      failures,
      windowMinutes,
      threshold,
    });
  }

  private async emitAlertWithCooldown(alertKey: string, cooldownMs: number, payload: AlertPayload): Promise<void> {
    const now = Date.now();
    if (now < (quietUntilByKey[alertKey] ?? 0)) {
      return;
    }

    // Claimed before sending, so failures arriving together raise one alert and not one each.
    quietUntilByKey[alertKey] = now + cooldownMs;
    logger.error("[ops-alert] threshold exceeded", {
      alertKey,
      ...payload,
    });

    const webhookUrl = process.env.OPS_ALERT_WEBHOOK_URL;
    if (!webhookUrl) {
      return;
    }

    const failure = await this.sendToWebhook(webhookUrl, alertKey, payload);
    if (failure) {
      logger.warn("[ops-alert] webhook dispatch failed", { alertKey, reason: failure });
      // Nobody saw this alert, so the next one does not wait for the whole cooldown.
      quietUntilByKey[alertKey] = Date.now() + Math.min(WEBHOOK_RETRY_MS, cooldownMs);
    }
  }

  // Returns why the alert did not arrive, or null when the webhook accepted it.
  private async sendToWebhook(webhookUrl: string, alertKey: string, payload: AlertPayload): Promise<string | null> {
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: buildAlertText(alertKey, payload),
          alertKey,
          timestamp: new Date().toISOString(),
          ...payload,
        }),
        // A webhook that never answers must not hold up the notifications waiting behind it.
        signal: AbortSignal.timeout(5_000),
      });
      return response.ok ? null : `HTTP ${response.status}`;
    } catch (error) {
      return describeWebhookError(error);
    }
  }

  static parseMetadata = parseJsonSafe;
}