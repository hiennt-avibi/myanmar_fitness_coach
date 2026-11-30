-- Reason for CMS grants/credit adjustments (support audit trail).
ALTER TABLE "CreditLedger" ADD COLUMN "note" TEXT NOT NULL DEFAULT '';
