-- Workouts groups and Today cards share one section. HomeCollection stays; the app still reads it.
CREATE TABLE "HomeSection" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "place" TEXT NOT NULL,
  "title" JSONB NOT NULL,
  "focus" TEXT,
  "workoutsOrder" INTEGER NOT NULL DEFAULT 0,
  "todayOrder" INTEGER NOT NULL DEFAULT 0,
  "showOnWorkouts" BOOLEAN NOT NULL DEFAULT true,
  "showOnToday" BOOLEAN NOT NULL DEFAULT false,
  "todayImageUrl" TEXT,
  "todayImagePos" TEXT NOT NULL DEFAULT '50% 40%',
  "todayMinutes" INTEGER,
  "access" TEXT NOT NULL DEFAULT 'premium',
  "status" TEXT NOT NULL DEFAULT 'draft',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "HomeSection_slug_place_key" ON "HomeSection"("slug", "place");
CREATE INDEX "HomeSection_place_status_workoutsOrder_idx" ON "HomeSection"("place", "status", "workoutsOrder");
CREATE INDEX "HomeSection_place_showOnToday_todayOrder_idx" ON "HomeSection"("place", "showOnToday", "todayOrder");

CREATE TABLE "HomeWorkout" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sectionId" TEXT NOT NULL,
  "title" JSONB NOT NULL,
  "imageUrl" TEXT,
  "imagePos" TEXT NOT NULL DEFAULT '50% 40%',
  "minutes" INTEGER NOT NULL,
  "mode" TEXT NOT NULL DEFAULT 'auto',
  "position" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'published',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "HomeWorkout_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "HomeSection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "HomeWorkout_sectionId_position_key" ON "HomeWorkout"("sectionId", "position");
CREATE INDEX "HomeWorkout_sectionId_status_idx" ON "HomeWorkout"("sectionId", "status");

CREATE TABLE "HomeWorkoutItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "workoutId" TEXT NOT NULL,
  "exerciseId" TEXT NOT NULL,
  "catalogVideoId" TEXT,
  "position" INTEGER NOT NULL,
  CONSTRAINT "HomeWorkoutItem_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "HomeWorkout" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HomeWorkoutItem_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "HomeWorkoutItem_catalogVideoId_fkey" FOREIGN KEY ("catalogVideoId") REFERENCES "CatalogVideo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "HomeWorkoutItem_workoutId_position_key" ON "HomeWorkoutItem"("workoutId", "position");
CREATE INDEX "HomeWorkoutItem_exerciseId_idx" ON "HomeWorkoutItem"("exerciseId");
CREATE INDEX "HomeWorkoutItem_catalogVideoId_idx" ON "HomeWorkoutItem"("catalogVideoId");
