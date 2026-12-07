-- Dépôts en crypto
ALTER TYPE "DepositMethod" ADD VALUE IF NOT EXISTS 'CRYPTO';

ALTER TABLE "Deposit"
  ADD COLUMN "cryptoAsset" TEXT,
  ADD COLUMN "cryptoNetwork" TEXT,
  ADD COLUMN "cryptoAddress" TEXT,
  ADD COLUMN "cryptoAmount" DECIMAL(28,10),
  ADD COLUMN "cryptoReceived" DECIMAL(28,10),
  ADD COLUMN "cryptoRateEur" DECIMAL(20,8),
  ADD COLUMN "txHash" TEXT;
