-- Migrazione ADDITIVA per il Programma Partner (FASE 2).
-- Crea enum, profili Partner, storico decisioni amministrative e struttura
-- definitiva per attribuzioni, commissioni e payout (popolate in FASE 3).
-- Non modifica tabelle esistenti, non esegue backfill e non elimina dati.

-- CreateEnum
CREATE TYPE "PartnerStatus" AS ENUM ('PENDING', 'ATTIVO', 'RIFIUTATO', 'SOSPESO', 'BANNATO');

-- CreateEnum
CREATE TYPE "PartnerDecisionAction" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'SUSPENDED', 'REACTIVATED', 'BANNED', 'IDENTITY_RECHECK');

-- CreateEnum
CREATE TYPE "PartnerAttributionStatus" AS ENUM ('VALID', 'REVERSED');

-- CreateEnum
CREATE TYPE "PartnerCommissionState" AS ENUM ('AVAILABLE', 'PENDING', 'PAID', 'REVERSED');

-- CreateEnum
CREATE TYPE "PartnerPayoutStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'PAID', 'REJECTED');

-- CreateTable
CREATE TABLE "PartnerProfile" (
    "id" TEXT NOT NULL,
    "userEmail" VARCHAR(255) NOT NULL,
    "status" "PartnerStatus" NOT NULL DEFAULT 'PENDING',
    "firstName" VARCHAR(120) NOT NULL,
    "lastName" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "adultConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "fiscalResidenceCountry" VARCHAR(2) NOT NULL,
    "fiscalCode" VARCHAR(16),
    "fiscalCodeNormalized" VARCHAR(16),
    "vatNumber" VARCHAR(32),
    "vatNumberNormalized" VARCHAR(32),
    "regolamentoVersion" VARCHAR(32) NOT NULL,
    "regolamentoAcceptedAt" TIMESTAMP(3) NOT NULL,
    "address" VARCHAR(255),
    "streetNumber" VARCHAR(32),
    "city" VARCHAR(120),
    "province" VARCHAR(120),
    "postalCode" VARCHAR(16),
    "country" VARCHAR(120),
    "iban" VARCHAR(34),
    "accountHolderName" VARCHAR(255),
    "bankDetailsUpdatedAt" TIMESTAMP(3),
    "partnerCode" VARCHAR(32),
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "suspendedAt" TIMESTAMP(3),
    "bannedAt" TIMESTAMP(3),
    "fiscalVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerDecision" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "action" "PartnerDecisionAction" NOT NULL,
    "previousStatus" "PartnerStatus",
    "newStatus" "PartnerStatus" NOT NULL,
    "reason" TEXT,
    "adminEmail" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerAttribution" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "purchaseId" VARCHAR(255) NOT NULL,
    "productSlug" VARCHAR(64) NOT NULL,
    "saleAmountCents" INTEGER NOT NULL,
    "commissionCents" INTEGER NOT NULL,
    "currency" VARCHAR(8) NOT NULL DEFAULT 'EUR',
    "status" "PartnerAttributionStatus" NOT NULL DEFAULT 'VALID',
    "attributedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerAttribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerCommissionEntry" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "attributionId" TEXT,
    "payoutId" TEXT,
    "state" "PartnerCommissionState" NOT NULL DEFAULT 'AVAILABLE',
    "amountCents" INTEGER NOT NULL,
    "currency" VARCHAR(8) NOT NULL DEFAULT 'EUR',
    "reason" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerCommissionEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartnerPayout" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" VARCHAR(8) NOT NULL DEFAULT 'EUR',
    "status" "PartnerPayoutStatus" NOT NULL DEFAULT 'REQUESTED',
    "ibanSnapshot" VARCHAR(34),
    "accountHolderSnapshot" VARCHAR(255),
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "processedBy" VARCHAR(255),
    "reference" VARCHAR(255),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerPayout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PartnerProfile_userEmail_key" ON "PartnerProfile"("userEmail");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerProfile_partnerCode_key" ON "PartnerProfile"("partnerCode");

-- CreateIndex
CREATE INDEX "PartnerProfile_status_idx" ON "PartnerProfile"("status");

-- CreateIndex
CREATE INDEX "PartnerProfile_fiscalCodeNormalized_idx" ON "PartnerProfile"("fiscalCodeNormalized");

-- CreateIndex
CREATE INDEX "PartnerProfile_vatNumberNormalized_idx" ON "PartnerProfile"("vatNumberNormalized");

-- CreateIndex
CREATE INDEX "PartnerProfile_status_requestedAt_idx" ON "PartnerProfile"("status", "requestedAt");

-- CreateIndex
CREATE INDEX "PartnerDecision_partnerId_createdAt_idx" ON "PartnerDecision"("partnerId", "createdAt");

-- CreateIndex
CREATE INDEX "PartnerDecision_adminEmail_createdAt_idx" ON "PartnerDecision"("adminEmail", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerAttribution_purchaseId_key" ON "PartnerAttribution"("purchaseId");

-- CreateIndex
CREATE INDEX "PartnerAttribution_partnerId_attributedAt_idx" ON "PartnerAttribution"("partnerId", "attributedAt");

-- CreateIndex
CREATE INDEX "PartnerAttribution_partnerId_status_idx" ON "PartnerAttribution"("partnerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PartnerCommissionEntry_attributionId_key" ON "PartnerCommissionEntry"("attributionId");

-- CreateIndex
CREATE INDEX "PartnerCommissionEntry_partnerId_state_idx" ON "PartnerCommissionEntry"("partnerId", "state");

-- CreateIndex
CREATE INDEX "PartnerCommissionEntry_partnerId_createdAt_idx" ON "PartnerCommissionEntry"("partnerId", "createdAt");

-- CreateIndex
CREATE INDEX "PartnerPayout_partnerId_status_idx" ON "PartnerPayout"("partnerId", "status");

-- CreateIndex
CREATE INDEX "PartnerPayout_partnerId_requestedAt_idx" ON "PartnerPayout"("partnerId", "requestedAt");

-- AddForeignKey
ALTER TABLE "PartnerProfile" ADD CONSTRAINT "PartnerProfile_userEmail_fkey" FOREIGN KEY ("userEmail") REFERENCES "User"("email") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerDecision" ADD CONSTRAINT "PartnerDecision_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerAttribution" ADD CONSTRAINT "PartnerAttribution_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerCommissionEntry" ADD CONSTRAINT "PartnerCommissionEntry_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerCommissionEntry" ADD CONSTRAINT "PartnerCommissionEntry_attributionId_fkey" FOREIGN KEY ("attributionId") REFERENCES "PartnerAttribution"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerCommissionEntry" ADD CONSTRAINT "PartnerCommissionEntry_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "PartnerPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartnerPayout" ADD CONSTRAINT "PartnerPayout_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "PartnerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
