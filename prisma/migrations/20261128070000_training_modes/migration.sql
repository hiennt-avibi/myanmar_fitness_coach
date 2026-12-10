CREATE TABLE "TrainingSetting" (
  "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'main',
  "home" BOOLEAN NOT NULL DEFAULT true,
  "gym" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "TrainingSetting" ("id", "home", "gym") VALUES ('main', true, true);
