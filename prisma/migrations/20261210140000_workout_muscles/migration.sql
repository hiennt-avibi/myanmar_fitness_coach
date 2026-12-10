-- Optional muscle ticks on a CMS workout card. Empty follows the parent group.
ALTER TABLE "HomeWorkout" ADD COLUMN "muscles" JSONB NOT NULL DEFAULT '[]';
