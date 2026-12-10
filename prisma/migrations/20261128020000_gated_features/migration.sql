-- Owner rule: a feature is limited by package only when the CMS marks it so; otherwise everyone can use it.
-- Starting set: AI weekly plan updates, AI weekly review and detailed charts are package benefits; coach, workouts,
-- custom workouts and meal AI are open to all (AI actions still spend credits as set in the CMS).
UPDATE "BillingSetting" SET "premiumFeatures"='["ai_plan","progress_review","progress_charts"]',
  "creditCosts"='{"ai_coach":1,"ai_plan":1,"progress_review":1,"meal_photo":1,"food_parse":1,"sets_parse":0,"workout_pick":0}' WHERE "id"='main';
