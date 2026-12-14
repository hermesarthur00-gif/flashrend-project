-- Mesure d'audience (sans cookie ni IP)
CREATE TABLE "PageView" (
  "id" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "path" TEXT NOT NULL,
  "visitor" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "country" TEXT,
  "device" TEXT NOT NULL,
  CONSTRAINT "PageView_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PageView_day_idx" ON "PageView"("day");
CREATE INDEX "PageView_day_visitor_idx" ON "PageView"("day", "visitor");
