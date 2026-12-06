-- Migrazione ADDITIVA e sicura: aggiunge il campo facoltativo `replayUrl`
-- (replay YouTube "Non in elenco") al modello LiveEvent.
-- Nessuna nuova tabella, nessun backfill, nessuna modifica ai biglietti o agli
-- eventi esistenti: il campo resta NULL finché l'amministratore non lo imposta.

-- AlterTable
ALTER TABLE "LiveEvent" ADD COLUMN "replayUrl" TEXT;
