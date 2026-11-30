-- Proposal: package taglines and the monthly prize plan (top 5 paid subscribers by XP; OFF until Mytel confirms budget).
ALTER TABLE "BillingPackage" ADD COLUMN "taglineEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BillingPackage" ADD COLUMN "taglineMy" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BillingSetting" ADD COLUMN "prizeEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "BillingSetting" ADD COLUMN "prizeAmounts" JSONB NOT NULL DEFAULT '[500000,400000,300000,200000,100000]';
ALTER TABLE "BillingSetting" ADD COLUMN "prizeCurrency" TEXT NOT NULL DEFAULT 'Ks';
ALTER TABLE "BillingSetting" ADD COLUMN "xpRules" JSONB NOT NULL DEFAULT '{"workout":50,"water":10,"streak7":100,"monthlyPackage":200}';
UPDATE "BillingPackage" SET "taglineEn"='Workouts, videos and voice', "taglineMy"='လေ့ကျင့်ခန်း၊ ဗီဒီယိုနှင့် အသံ' WHERE "id"='pkg-free';
UPDATE "BillingPackage" SET "taglineEn"='Full AI coach', "taglineMy"='AI နည်းပြ အပြည့်' WHERE "id"='pkg-day';
UPDATE "BillingPackage" SET "taglineEn"='Weekly plan updates', "taglineMy"='အပတ်စဉ် အစီအစဉ် အပ်ဒိတ်' WHERE "id"='pkg-week';
UPDATE "BillingPackage" SET "taglineEn"='Highest credit limit', "taglineMy"='ခရက်ဒစ် အများဆုံး' WHERE "id"='pkg-month';
UPDATE "BillingPackage" SET "taglineEn"='Buy on demand', "taglineMy"='လိုသလောက် ဝယ်ပါ' WHERE "kind"='topup';
