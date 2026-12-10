-- Credit model from the Mytel proposal: per-package credits and features, credit costs, wallets and a ledger.
ALTER TABLE "BillingPackage" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'subscription';
ALTER TABLE "BillingPackage" ADD COLUMN "credits" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "BillingPackage" ADD COLUMN "features" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "BillingSetting" ADD COLUMN "creditCosts" JSONB NOT NULL DEFAULT '{"ai_coach":1,"ai_plan":1,"progress_review":1}';

CREATE TABLE "CreditWallet" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "packageId" TEXT,
    "packageUntil" DATETIME,
    "packageCredits" INTEGER NOT NULL DEFAULT 0,
    "topupCredits" INTEGER NOT NULL DEFAULT 0,
    "freeDay" TEXT NOT NULL DEFAULT '',
    "freeUsed" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CreditWallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "CreditLedger" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "ref" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CreditLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CreditLedger_ref_key" ON "CreditLedger"("ref");
CREATE INDEX "CreditLedger_userId_createdAt_idx" ON "CreditLedger"("userId", "createdAt");

-- Proposal packages (owner: "làm như proposal"). Workouts, videos and voice are free for everyone.
UPDATE "BillingPackage" SET "kind"='free', "credits"=20, "features"='["ai_coach","workout_groups","workout_options","progress_charts"]' WHERE "id"='pkg-free';
UPDATE "BillingPackage" SET "code"='DAILY_FIT', "nameEn"='Daily', "nameMy"='နေ့စဉ်', "price"=179, "durationDays"=1, "credits"=100, "autoRenew"=true, "recommended"=false, "active"=true, "sortOrder"=1, "features"='["ai_coach","workout_groups","workout_options","progress_charts","progress_review"]' WHERE "id"='pkg-day';
UPDATE "BillingPackage" SET "code"='WEEKLY_FIT', "nameEn"='Weekly', "nameMy"='အပတ်စဉ်', "price"=1200, "durationDays"=7, "credits"=700, "autoRenew"=true, "recommended"=true, "active"=true, "sortOrder"=2, "features"='["ai_coach","workout_groups","workout_options","progress_charts","progress_review","ai_plan"]' WHERE "id"='pkg-week';
UPDATE "BillingPackage" SET "code"='MONTH_FIT', "nameEn"='Monthly', "nameMy"='လစဉ်', "price"=5399, "durationDays"=30, "credits"=3400, "autoRenew"=true, "recommended"=false, "active"=true, "sortOrder"=3, "features"='["ai_coach","workout_groups","workout_options","progress_charts","progress_review","ai_plan"]' WHERE "id"='pkg-month';
UPDATE "BillingPackage" SET "active"=false, "recommended"=false, "features"='["ai_coach","workout_groups","workout_options","progress_charts","progress_review","ai_plan"]' WHERE "id" IN ('pkg-quarter','pkg-year');
INSERT INTO "BillingPackage" ("id","code","tier","kind","nameEn","nameMy","price","currency","durationDays","credits","features","autoRenew","recommended","active","sortOrder","createdAt","updatedAt") VALUES
 ('pkg-topup-200','TOPUP_200','premium','topup','200 credits','ခရက်ဒစ် ၂၀၀',349,'Ks',0,200,'[]',false,false,true,10,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-topup-600','TOPUP_600','premium','topup','600 credits','ခရက်ဒစ် ၆၀၀',999,'Ks',0,600,'[]',false,false,true,11,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-topup-2000','TOPUP_2000','premium','topup','2,000 credits','ခရက်ဒစ် ၂၀၀၀',3049,'Ks',0,2000,'[]',false,false,true,12,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000);
