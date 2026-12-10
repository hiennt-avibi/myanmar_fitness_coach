-- Stretch videos per package (owner 2026-12-04): Free opens the first 4, paid packages all (0).
ALTER TABLE "BillingPackage" ADD COLUMN "stretchVideos" INTEGER NOT NULL DEFAULT 0;
UPDATE "BillingPackage" SET "stretchVideos" = 4 WHERE "kind" = 'free';
-- Free credits given once instead of every day (CMS switch; off = daily as before).
ALTER TABLE "BillingSetting" ADD COLUMN "freeOnce" BOOLEAN NOT NULL DEFAULT false;
