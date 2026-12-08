-- Custom muscle groups. Exercises carry tag group:<slug>. Cards store the same value as focus.
CREATE TABLE "CatalogGroup" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "title" JSONB NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'published',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "CatalogGroup_slug_key" ON "CatalogGroup"("slug");
