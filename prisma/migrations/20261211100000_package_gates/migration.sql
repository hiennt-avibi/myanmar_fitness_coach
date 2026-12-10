-- Owner sheet "Tinh nang theo goi" (2026-12): Gym, Build a workout (custom_workout) and Light/Hard intensity (workout_options)
-- are package benefits. Additive only: keeps every key the CMS already limits, and ticks the new ones on the lowest
-- subscription (Daily); the tier ladder passes them up to Weekly and Monthly. Free is untouched, so Free is locked out.
-- Weekly report (progress_review) and AI plan (ai_plan) were already limited; which tier ticks them stays a CMS choice.
UPDATE "BillingSetting" SET "premiumFeatures" = (
  SELECT json_group_array(value) FROM (
    SELECT value FROM json_each("BillingSetting"."premiumFeatures")
    UNION SELECT 'gym' UNION SELECT 'custom_workout' UNION SELECT 'workout_options'))
WHERE "id" = 'main' AND json_valid("premiumFeatures");

UPDATE "BillingPackage" SET "features" = (
  SELECT json_group_array(value) FROM (
    SELECT value FROM json_each("BillingPackage"."features")
    UNION SELECT 'gym' UNION SELECT 'custom_workout' UNION SELECT 'workout_options'))
WHERE "id" = (SELECT "id" FROM "BillingPackage" WHERE "kind" = 'subscription' AND "active" = 1 ORDER BY "sortOrder" ASC, "price" ASC LIMIT 1)
  AND json_valid("features");
