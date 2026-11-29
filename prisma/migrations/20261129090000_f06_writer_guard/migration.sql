-- Run after the original F-06 backfill and before the new application serves.
-- The lock waits for existing writers and blocks new writers until the guard
-- and the repair commit together.
BEGIN;

LOCK TABLE "Loan" IN SHARE ROW EXCLUSIVE MODE;

CREATE OR REPLACE FUNCTION "Loan_fill_missing_dueAt"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."dueAt" IS NULL THEN
    NEW."dueAt" := NEW."checkedOutAt" + INTERVAL '168 hours';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "Loan_dueAt_writer_guard" ON "Loan";
CREATE TRIGGER "Loan_dueAt_writer_guard"
BEFORE INSERT OR UPDATE ON "Loan"
FOR EACH ROW EXECUTE FUNCTION "Loan_fill_missing_dueAt"();

UPDATE "Loan"
SET "dueAt" = "checkedOutAt" + INTERVAL '168 hours'
WHERE "dueAt" IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Loan" WHERE "dueAt" IS NULL) THEN
    RAISE EXCEPTION 'F-06 writer guard left loans without due dates';
  END IF;
END;
$$;

COMMIT;
