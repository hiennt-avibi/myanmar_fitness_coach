-- Prisma stores SQLite DateTime values as epoch milliseconds. Normalize SQL-backfilled timestamps
-- so a newly published recording sorts after a migrated legacy recording, regardless of storage type.
UPDATE "CatalogVideo" SET "updatedAt" = CAST(strftime('%s', "updatedAt") AS INTEGER) * 1000 WHERE typeof("updatedAt") = 'text';
UPDATE "CatalogVideo" SET "createdAt" = CAST(strftime('%s', "createdAt") AS INTEGER) * 1000 WHERE typeof("createdAt") = 'text';
UPDATE "Trainer" SET "createdAt" = CAST(strftime('%s', "createdAt") AS INTEGER) * 1000 WHERE typeof("createdAt") = 'text';
