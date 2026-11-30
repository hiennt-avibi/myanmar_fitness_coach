-- Demo purchase switch (ON for the POC: confirming a package activates it without payment) and the support trail.
ALTER TABLE "BillingSetting" ADD COLUMN "demoPurchase" BOOLEAN NOT NULL DEFAULT true;
CREATE TABLE "SupportLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SupportLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "SupportLog_userId_createdAt_idx" ON "SupportLog"("userId", "createdAt");
