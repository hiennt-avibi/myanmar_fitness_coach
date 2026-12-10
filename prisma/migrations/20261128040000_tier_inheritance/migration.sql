-- Tier ladder (owner rule): a subscription inherits Free and every subscription placed before it, so each package
-- stores only what it adds. Daily adds weekly review + charts; Weekly adds AI plan updates; Monthly adds the most credits.
UPDATE "BillingPackage" SET "features"='["progress_review","progress_charts"]' WHERE "id"='pkg-day';
UPDATE "BillingPackage" SET "features"='["ai_plan"]' WHERE "id"='pkg-week';
UPDATE "BillingPackage" SET "features"='[]' WHERE "id"='pkg-month';
