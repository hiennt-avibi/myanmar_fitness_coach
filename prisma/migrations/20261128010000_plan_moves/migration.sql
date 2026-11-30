-- Plan level per package (CMS): Free keeps a basic plan (first 4 moves of each day); paid packages get the full plan.
-- Value ladder: Free = workouts + basic plan + 20 AI credits/day; Daily adds full plan, charts and progress review;
-- Weekly/Monthly add AI weekly plan updates (rebuilt right away on upgrade).
ALTER TABLE "BillingPackage" ADD COLUMN "planMoves" INTEGER NOT NULL DEFAULT 0;
UPDATE "BillingPackage" SET "planMoves"=4, "features"='["ai_coach","workout_groups","workout_options"]' WHERE "id"='pkg-free';
UPDATE "BillingPackage" SET "features"='["ai_coach","workout_groups","workout_options","progress_charts","progress_review"]' WHERE "id"='pkg-day';
