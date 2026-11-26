ALTER TABLE "Exercise" ADD COLUMN "cmsManaged" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "Trainer" (
  "id" TEXT NOT NULL PRIMARY KEY, "name" TEXT NOT NULL, "bio" TEXT NOT NULL DEFAULT '',
  "active" BOOLEAN NOT NULL DEFAULT true, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "CatalogVideo" (
  "id" TEXT NOT NULL PRIMARY KEY, "exerciseId" TEXT NOT NULL, "trainerId" TEXT,
  "title" TEXT NOT NULL, "url" TEXT NOT NULL, "posterUrl" TEXT,
  "status" TEXT NOT NULL DEFAULT 'draft', "rightsConfirmed" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CatalogVideo_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CatalogVideo_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "Trainer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "CatalogVideo_exerciseId_status_idx" ON "CatalogVideo"("exerciseId", "status");
CREATE INDEX "CatalogVideo_trainerId_status_idx" ON "CatalogVideo"("trainerId", "status");
-- Existing supplied clips retain their current availability and provenance. No new rights claim.
INSERT INTO "CatalogVideo" ("id", "exerciseId", "title", "url", "posterUrl", "status")
SELECT 'legacy-' || "id", "id", "name", "videoUrl", "thumbnailUrl", 'published'
FROM "Exercise" WHERE "videoUrl" IS NOT NULL AND "videoUrl" <> '';
