-- Packages + Premium feature flags edited in the CMS. Free mode is ON: nothing is locked and nothing is charged.
ALTER TABLE "FitnessProfile" ADD COLUMN "premiumUntil" DATETIME;

CREATE TABLE "BillingPackage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "tier" TEXT NOT NULL DEFAULT 'premium',
    "nameEn" TEXT NOT NULL,
    "nameMy" TEXT NOT NULL,
    "price" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'Ks',
    "durationDays" INTEGER NOT NULL DEFAULT 0,
    "autoRenew" BOOLEAN NOT NULL DEFAULT true,
    "recommended" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "BillingPackage_code_key" ON "BillingPackage"("code");

CREATE TABLE "BillingSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'main',
    "freeMode" BOOLEAN NOT NULL DEFAULT true,
    "premiumFeatures" JSONB NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- Starting packages (prices are placeholders the owner edits in the CMS). Timestamps as epoch ms like Prisma writes.
INSERT INTO "BillingPackage" ("id","code","tier","nameEn","nameMy","price","currency","durationDays","autoRenew","recommended","active","sortOrder","createdAt","updatedAt") VALUES
 ('pkg-free','FREE','free','Free','အခမဲ့',0,'Ks',0,false,false,true,0,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-day','FIT_DAILY','premium','Daily','နေ့စဉ်',199,'Ks',1,true,false,true,1,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-week','FIT_WEEKLY','premium','Weekly','အပတ်စဉ်',1199,'Ks',7,true,false,true,2,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-month','FIT_MONTHLY','premium','Monthly','လစဉ်',4999,'Ks',30,true,true,true,3,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-quarter','FIT_QUARTERLY','premium','3 months','၃ လ',12499,'Ks',90,false,false,true,4,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000),
 ('pkg-year','FIT_YEARLY','premium','Yearly','နှစ်စဉ်',39999,'Ks',365,false,false,true,5,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000);
INSERT INTO "BillingSetting" ("id","freeMode","premiumFeatures","updatedAt") VALUES
 ('main',true,'["ai_plan","ai_coach","workout_groups","workout_options","progress_charts"]',CAST(strftime('%s','now') AS INTEGER)*1000);
