-- Section muscle tags for CMS multi-select. focus stays the app workout key.
ALTER TABLE "HomeSection" ADD COLUMN "muscles" JSONB NOT NULL DEFAULT '[]';

-- Idempotent backfill from the existing focus. Empty muscles only.
UPDATE "HomeSection" SET "muscles" = '["chest","shoulders","core"]' WHERE "focus" = 'upperCore' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["chest","shoulders","arms"]' WHERE "focus" = 'push' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["back","arms"]' WHERE "focus" = 'pull' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["chest"]' WHERE "focus" = 'chest' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["back"]' WHERE "focus" = 'back' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["shoulders"]' WHERE "focus" = 'shoulders' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["arms"]' WHERE "focus" = 'arms' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["legs"]' WHERE "focus" = 'legs' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["core"]' WHERE "focus" = 'core' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["stretch"]' WHERE "focus" = 'stretch' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["cardio"]' WHERE "focus" = 'cardio' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["all"]' WHERE "focus" = 'all' AND "muscles" = '[]';
UPDATE "HomeSection" SET "muscles" = '["upper"]' WHERE "focus" = 'upper' AND "muscles" = '[]';
-- Custom group:<slug> and any leftover single focus become a one-key array.
UPDATE "HomeSection"
SET "muscles" = json_array("focus")
WHERE "focus" IS NOT NULL AND trim("focus") != '' AND "muscles" = '[]';
