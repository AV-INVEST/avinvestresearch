-- Migrazione ADDITIVA FASE 3: motore economico del Programma Partner.
-- Le tabelle Partner create nella FASE 2 sono vuote (vengono popolate solo qui),
-- quindi l'aggiunta di colonne NOT NULL non richiede backfill e non distrugge
-- dati. Nessun reset, nessuna migrazione distruttiva.

-- CreateEnum
CREATE TYPE "PartnerAttributionSource" AS ENUM ('PURCHASE', 'LIVE_EVENT_TICKET', 'SUBSCRIPTION_FIRST_PAYMENT');

-- CreateEnum
CREATE TYPE "PartnerCommissionEntryKind" AS ENUM ('ACCRUAL', 'REVERSAL', 'RESERVE', 'UNRESERVE', 'SETTLE');

-- CreateEnum
CREATE TYPE "PartnerJobStatus" AS ENUM ('PENDING', 'DONE', 'FAILED');

-- AlterTable PartnerProfile: amministratore della verifica/ri-verifica identità
ALTER TABLE "PartnerProfile" ADD COLUMN "fiscalVerifiedBy" VARCHAR(255);

-- AlterTable PartnerAttribution: identificativi non ambigui, base commissionabile e tracciabilità Stripe
DROP INDEX "PartnerAttribution_purchaseId_key";
ALTER TABLE "PartnerAttribution" DROP COLUMN "purchaseId";
ALTER TABLE "PartnerAttribution"
    ADD COLUMN "saleId" VARCHAR(255) NOT NULL,
    ADD COLUMN "sourceType" "PartnerAttributionSource" NOT NULL,
    ADD COLUMN "baseCents" INTEGER NOT NULL,
    ADD COLUMN "reversedCents" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "commissionRateBps" INTEGER NOT NULL,
    ADD COLUMN "stripeCheckoutSessionId" VARCHAR(255),
    ADD COLUMN "stripePaymentIntentId" VARCHAR(255),
    ADD COLUMN "stripeSubscriptionId" VARCHAR(255),
    ADD COLUMN "stripeInvoiceId" VARCHAR(255),
    ADD COLUMN "referredAt" TIMESTAMP(3),
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "PartnerAttribution_saleId_key" ON "PartnerAttribution"("saleId");

-- CreateIndex
CREATE INDEX "PartnerAttribution_partnerId_sourceType_idx" ON "PartnerAttribution"("partnerId", "sourceType");

-- CreateIndex
CREATE INDEX "PartnerAttribution_stripePaymentIntentId_idx" ON "PartnerAttribution"("stripePaymentIntentId");

-- CreateIndex
CREATE INDEX "PartnerAttribution_stripeSubscriptionId_idx" ON "PartnerAttribution"("stripeSubscriptionId");

-- AlterTable PartnerCommissionEntry: voci multiple idempotenti per la stessa vendita
DROP INDEX "PartnerCommissionEntry_attributionId_key";
ALTER TABLE "PartnerCommissionEntry"
    ADD COLUMN "kind" "PartnerCommissionEntryKind" NOT NULL DEFAULT 'ACCRUAL',
    ADD COLUMN "idempotencyKey" VARCHAR(255) NOT NULL,
    ADD COLUMN "reversalBaseCents" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "PartnerCommissionEntry_idempotencyKey_key" ON "PartnerCommissionEntry"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PartnerCommissionEntry_attributionId_idx" ON "PartnerCommissionEntry"("attributionId");

-- CreateIndex
CREATE INDEX "PartnerCommissionEntry_payoutId_idx" ON "PartnerCommissionEntry"("payoutId");

-- AlterTable PartnerPayout: gestione amministrativa del bonifico manuale
ALTER TABLE "PartnerPayout"
    ADD COLUMN "takenBy" VARCHAR(255),
    ADD COLUMN "takenAt" TIMESTAMP(3),
    ADD COLUMN "rejectedBy" VARCHAR(255),
    ADD COLUMN "rejectedAt" TIMESTAMP(3),
    ADD COLUMN "rejectionReason" TEXT,
    ADD COLUMN "confirmedBy" VARCHAR(255),
    ADD COLUMN "bankTransferDate" TIMESTAMP(3),
    ADD COLUMN "bankVerifiedAt" TIMESTAMP(3),
    ADD COLUMN "bankVerifiedBy" VARCHAR(255),
    ADD COLUMN "verificationRequired" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex: il riferimento del bonifico è univoco (nessuna registrazione duplicata).
-- La tabella è vuota (programma chiuso): l'indice univoco non trova duplicati.
CREATE UNIQUE INDEX "PartnerPayout_reference_key" ON "PartnerPayout"("reference");

-- CreateIndex
CREATE INDEX "PartnerPayout_status_requestedAt_idx" ON "PartnerPayout"("status", "requestedAt");

-- CreateTable PartnerJob (coda persistente dei lavori Partner)
CREATE TABLE "PartnerJob" (
    "id" TEXT NOT NULL,
    "kind" VARCHAR(48) NOT NULL,
    "status" "PartnerJobStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PartnerJob_status_createdAt_idx" ON "PartnerJob"("status", "createdAt");
