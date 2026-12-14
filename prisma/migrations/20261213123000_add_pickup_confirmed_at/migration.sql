-- Add pickup confirmation timestamp
ALTER TABLE "Job"
ADD COLUMN "pickupConfirmedAt" TIMESTAMP(3);

-- Preserve existing pickup confirmations
UPDATE "Job"
SET "pickupConfirmedAt" = COALESCE(
    "readyNotifiedAt",
    "pickedUpAt",
    "updatedAt"
)
WHERE "fulfillmentMethod" = 'pickup'
AND "pickupConfirmedAt" IS NULL;