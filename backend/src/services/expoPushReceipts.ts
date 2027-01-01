// Reads Expo's push receipts: what Google or Apple answered after Expo accepted a message
// (https://docs.expo.dev/push-notifications/sending-notifications/#push-receipts).

export const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";

// Expo refuses a request for more receipts than this.
export const EXPO_MAX_RECEIPTS = 1000;

export interface ExpoReceipt {
  status?: string;
  message?: string;
  details?: { error?: string };
}

export interface ExpoReceiptOptions {
  fetchImpl?: typeof fetch;
  accessToken?: string | null;
  timeoutMs?: number;
}

// The Expo project cannot send to Google or Apple at all, so every phone is affected.
const CREDENTIAL_ERRORS = new Set(["InvalidCredentials", "MismatchSenderId"]);

export function isCredentialError(code: string | null | undefined): boolean {
  return code != null && CREDENTIAL_ERRORS.has(code);
}

// Returns receipts by ticket id. Expo leaves out a ticket it has no receipt for. Throws when the
// request itself fails, so the caller never mistakes an outage for missing receipts.
export async function fetchExpoReceipts(
  ticketIds: string[],
  options: ExpoReceiptOptions = {},
): Promise<Map<string, ExpoReceipt>> {
  if (ticketIds.length === 0) return new Map();
  if (ticketIds.length > EXPO_MAX_RECEIPTS) {
    throw new Error(`Expo returns at most ${EXPO_MAX_RECEIPTS} receipts per request, asked for ${ticketIds.length}`);
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const accessToken = options.accessToken ?? process.env.EXPO_ACCESS_TOKEN ?? null;
  const response = await fetchImpl(EXPO_RECEIPTS_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ ids: ticketIds }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
  });
  if (!response.ok) throw new Error(`Expo receipts request failed with HTTP ${response.status}`);

  const body = (await response.json()) as { data?: Record<string, ExpoReceipt> } | null;
  if (!body?.data || typeof body.data !== "object") throw new Error("Expo receipts response has no data");
  return new Map(Object.entries(body.data));
}
