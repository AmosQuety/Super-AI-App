-- Keeps Expo's delivery receipt next to the "sent" event it belongs to. Every column is optional,
-- so existing rows and browser pushes (which have no receipt) are unaffected.
-- IF NOT EXISTS: production is updated with `prisma db push`, which may have added them already.
SET lock_timeout = '5s';

ALTER TABLE "push_delivery_events"
  ADD COLUMN IF NOT EXISTS "mobilePushTokenId" TEXT,
  ADD COLUMN IF NOT EXISTS "ticketId" TEXT,
  ADD COLUMN IF NOT EXISTS "receiptStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "receiptError" TEXT,
  ADD COLUMN IF NOT EXISTS "receiptCheckedAt" TIMESTAMP(3);

ALTER TABLE "mobile_push_tokens"
  ADD COLUMN IF NOT EXISTS "registeredAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "push_delivery_events_receiptStatus_createdAt_idx"
  ON "push_delivery_events"("receiptStatus", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'push_delivery_events_mobilePushTokenId_fkey'
      AND conrelid = '"push_delivery_events"'::regclass
  ) THEN
    ALTER TABLE "push_delivery_events"
      ADD CONSTRAINT "push_delivery_events_mobilePushTokenId_fkey"
      FOREIGN KEY ("mobilePushTokenId") REFERENCES "mobile_push_tokens"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

RESET lock_timeout;
