import { ExpoReceipt, isCredentialError } from "./expoPushReceipts";

// Expo deletes receipts after 24 hours, so a later answer will never come.
export const RECEIPT_LIFETIME_MS = 24 * 3_600_000;

export type ReceiptStatus = "pending" | "delivered" | "failed" | "unknown";
 
export interface ReceiptDecision {
  status: ReceiptStatus;
  // Expo's error code, or null when there is no error.
  error: string | null;
  // The app was uninstalled or lost permission: stop sending to this phone.
  deactivateToken: boolean;
  // The Firebase or Apple credentials are refused: nobody gets notifications.
  alertCredentials: boolean;
}

// Decides what one receipt means. `receipt` is undefined when Expo has none for the ticket, and
// `ageMs` is how long ago the message was sent. A missing receipt is never counted as delivered.
export function decideReceipt(receipt: ExpoReceipt | undefined, ageMs: number): ReceiptDecision {
  if (!receipt) {
    if (ageMs < RECEIPT_LIFETIME_MS) {
      return { status: "pending", error: null, deactivateToken: false, alertCredentials: false };
    }
    return { status: "unknown", error: null, deactivateToken: false, alertCredentials: false };
  }

  switch (receipt.status) {
    case "ok":
      return { status: "delivered", error: null, deactivateToken: false, alertCredentials: false };
    default: {
      const code = receipt.details?.error ?? "UnknownError";
      return {
        status: "failed",
        error: code,
        deactivateToken: code === "DeviceNotRegistered",
        alertCredentials: isCredentialError(code),
      };
    }
  }
}
