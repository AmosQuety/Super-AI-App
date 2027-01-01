// Sends push notifications to the mobile app through Expo's push service
// (https://docs.expo.dev/push-notifications/sending-notifications/). The app registers an
// Expo push token; Expo delivers to Android through Firebase Cloud Messaging and to iOS through
// APNs, using the credentials stored with the Expo project, so the backend holds no Firebase or
// Apple key. If the Expo project turns on "enhanced security for push notifications", set
// EXPO_ACCESS_TOKEN on the server and it is sent with every request.

export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

// Expo accepts at most 100 messages in one request.
export const EXPO_MAX_BATCH = 100;

// Android shows task notifications on this channel; the app creates it with the same id.
export const ANDROID_TASK_CHANNEL = "tasks";

const EXPO_TOKEN_PATTERN = /^Expo(nent)?PushToken\[[^\]\s]+\]$/;

export function isExpoPushToken(token: unknown): token is string {
  return typeof token === "string" && token.length <= 255 && EXPO_TOKEN_PATTERN.test(token);
}

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: "default";
  priority: "high";
  channelId: string;
}

export interface MobileTaskNotification {
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export function buildExpoMessages(tokens: string[], notification: MobileTaskNotification): ExpoPushMessage[] {
  return tokens.map((to) => ({
    to,
    title: notification.title,
    body: notification.body,
    data: notification.data,
    sound: "default",
    priority: "high",
    channelId: ANDROID_TASK_CHANNEL,
  }));
}

export type ExpoTicketOutcome =
  | { token: string; status: "sent"; ticketId: string | null }
  // The token belongs to an app that was uninstalled or had notifications turned off; stop using it.
  | { token: string; status: "unregistered"; reason: string }
  | { token: string; status: "failed"; reason: string; transient: boolean; code?: string };

interface ExpoTicket {
  status?: string;
  id?: string;
  message?: string;
  details?: { error?: string };
}

// Rate limits pass on their own; a bad credential or message does not.
export function isTransientExpoError(code: string | null): boolean {
  return code === "MessageRateExceeded";
}

// Reads Expo's answer for one batch. Expo returns one ticket per message, in the same order.
export function readExpoTickets(tokens: string[], body: unknown): ExpoTicketOutcome[] {
  const data = (body as { data?: unknown } | null)?.data;
  const tickets: ExpoTicket[] = Array.isArray(data) ? (data as ExpoTicket[]) : [];
  return tokens.map((token, index) => {
    const ticket = tickets[index];
    if (!ticket) {
      return { token, status: "failed", reason: "No ticket returned for this message", transient: true };
    }
    if (ticket.status === "ok") {
      return { token, status: "sent", ticketId: ticket.id ?? null };
    }
    const code = ticket.details?.error ?? "UnknownError";
    const reason = `${code}${ticket.message ? `: ${ticket.message}` : ""}`.slice(0, 500);
    if (code === "DeviceNotRegistered") return { token, status: "unregistered", reason };
    return { token, status: "failed", reason, transient: isTransientExpoError(code), code };
  });
}

export interface ExpoSendOptions {
  fetchImpl?: typeof fetch;
  accessToken?: string | null;
  timeoutMs?: number;
}

// Sends every message, in batches, and reports one outcome per token. A whole batch that fails
// at the HTTP level is reported as failed for each of its tokens (transient for 429 and 5xx).
export async function sendExpoPush(
  messages: ExpoPushMessage[],
  options: ExpoSendOptions = {},
): Promise<ExpoTicketOutcome[]> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const accessToken = options.accessToken ?? process.env.EXPO_ACCESS_TOKEN ?? null;
  const outcomes: ExpoTicketOutcome[] = [];

  for (let start = 0; start < messages.length; start += EXPO_MAX_BATCH) {
    const batch = messages.slice(start, start + EXPO_MAX_BATCH);
    const tokens = batch.map((message) => message.to);
    try {
      const response = await fetchImpl(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          accept: "application/json",
          "accept-encoding": "gzip, deflate",
          "content-type": "application/json",
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
      });
      const text = await response.text();
      let body: unknown = null;
      try {
        body = text ? JSON.parse(text) : null;
      } catch {
        body = null;
      }
      if (!response.ok) {
        const transient = response.status === 429 || response.status >= 500;
        const reason = `Expo push HTTP ${response.status}`;
        outcomes.push(...tokens.map((token) => ({ token, status: "failed" as const, reason, transient })));
        continue;
      }
      outcomes.push(...readExpoTickets(tokens, body));
    } catch (error: any) {
      const reason = `Expo push request failed: ${error?.message ?? String(error)}`.slice(0, 500);
      outcomes.push(...tokens.map((token) => ({ token, status: "failed" as const, reason, transient: true })));
    }
  }

  return outcomes;
}
