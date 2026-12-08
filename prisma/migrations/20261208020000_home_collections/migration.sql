-- Workout cards for Today and Workouts. Empty table: the app keeps the static banners.
CREATE TABLE "HomeCollection" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "title" JSONB NOT NULL,
  "imageUrl" TEXT,
  "imagePos" TEXT NOT NULL DEFAULT '50% 40%',
  "minutes" INTEGER NOT NULL,
  "place" TEXT NOT NULL,
  "mode" TEXT NOT NULL DEFAULT 'auto',
  "focus" TEXT,
  "access" TEXT NOT NULL DEFAULT 'premium',
  "showOnToday" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "HomeCollection_slug_place_key" ON "HomeCollection"("slug", "place");
CREATE INDEX "HomeCollection_status_place_sortOrder_idx" ON "HomeCollection"("status", "place", "sortOrder");

CREATE TABLE "HomeCollectionItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "collectionId" TEXT NOT NULL,
  "exerciseId" TEXT NOT NULL,
  "catalogVideoId" TEXT,
  "position" INTEGER NOT NULL,
  CONSTRAINT "HomeCollectionItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "HomeCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HomeCollectionItem_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "HomeCollectionItem_catalogVideoId_fkey" FOREIGN KEY ("catalogVideoId") REFERENCES "CatalogVideo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "HomeCollectionItem_collectionId_position_key" ON "HomeCollectionItem"("collectionId", "position");
CREATE INDEX "HomeCollectionItem_exerciseId_idx" ON "HomeCollectionItem"("exerciseId");
CREATE INDEX "HomeCollectionItem_catalogVideoId_idx" ON "HomeCollectionItem"("catalogVideoId");
