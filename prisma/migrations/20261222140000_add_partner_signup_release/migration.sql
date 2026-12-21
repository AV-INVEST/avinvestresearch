-- Migrazione ADDITIVA: controllo di rilascio dell'apertura del Programma Partner.
-- Fail-closed: il default resta FALSE. Nessuna apertura automatica, nessun dato
-- distrutto. L'apertura effettiva del programma richiede lo stato ATTIVO e
-- l'autorizzazione esplicita dell'amministratore (signupReleased = true).
ALTER TABLE "PartnerProgramSetting"
    ADD COLUMN "signupReleased" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "signupReleasedBy" VARCHAR(255),
    ADD COLUMN "signupReleasedAt" TIMESTAMP(3);
