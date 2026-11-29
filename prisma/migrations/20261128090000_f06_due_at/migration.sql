BEGIN;

ALTER TABLE "Loan" ADD COLUMN "dueAt" TIMESTAMP(3);

UPDATE "Loan"
SET "dueAt" = "checkedOutAt" + INTERVAL '168 hours'
WHERE "dueAt" IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Loan" WHERE "dueAt" IS NULL) THEN
    RAISE EXCEPTION 'F-06 backfill left loans without due dates';
  END IF;
END $$;

COMMIT;
