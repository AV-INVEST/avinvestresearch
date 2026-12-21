-- Migrazione ADDITIVA per il Programma Partner (FASE 1).
-- Crea l'enum di stato e la tabella di configurazione a riga singola.
-- Non modifica tabelle esistenti, non esegue backfill e non elimina dati.
-- La riga "singleton" viene creata al primo salvataggio dal pannello admin;
-- in sua assenza lo stato è considerato IN_ARRIVO a livello applicativo.

-- CreateEnum
CREATE TYPE "PartnerProgramStatus" AS ENUM ('IN_ARRIVO', 'ATTIVO', 'SOSPESO');

-- CreateTable
CREATE TABLE "PartnerProgramSetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "status" "PartnerProgramStatus" NOT NULL DEFAULT 'IN_ARRIVO',
    "updatedBy" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerProgramSetting_pkey" PRIMARY KEY ("id")
);
