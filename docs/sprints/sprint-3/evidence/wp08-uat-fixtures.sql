-- Synthetic local UAT only. One-shot fixture; never run on assessed data.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
  IF current_database() <> 'wp08_uat_owned' OR current_user <> 'wp07' THEN
    RAISE EXCEPTION 'Refusing non-owned UAT database';
  END IF;
  IF EXISTS (SELECT 1 FROM "Asset" WHERE "assetCode" LIKE 'WP08-UAT-%')
     OR EXISTS (SELECT 1 FROM "User" WHERE "normalizedEmail" = 'borrower-b@example.test') THEN
    RAISE EXCEPTION 'UAT fixture already exists; use a fresh owned database';
  END IF;
  IF (SELECT count(*) FROM "User" WHERE "normalizedEmail" IN ('borrower@example.test','custodian@example.test') AND "isActive") <> 2 THEN
    RAISE EXCEPTION 'Expected seeded active synthetic accounts';
  END IF;
END $$;
INSERT INTO "User" (id,"normalizedEmail","displayName","passwordHash",role,"isActive","updatedAt")
SELECT gen_random_uuid()::text,'borrower-b@example.test','Synthetic Borrower B',"passwordHash",'BORROWER',true,now()
FROM "User" WHERE "normalizedEmail"='borrower@example.test';
INSERT INTO "EquipmentModel" (id,name,category,"updatedAt")
VALUES ('10000000-0000-4000-8000-000000000000','WP08 UAT Model','WP08 UAT',now());
INSERT INTO "Asset" (id,"equipmentModelId","assetCode",serviceability,"updatedAt") VALUES
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000000','WP08-UAT-S','SERVICEABLE',now()),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000000','WP08-UAT-M','MAINTENANCE',now()),
('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000000','WP08-UAT-L','SERVICEABLE',now()),
('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000000','WP08-UAT-C','SERVICEABLE',now()),
('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000000','WP08-UAT-R','SERVICEABLE',now()),
('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000000','WP08-UAT-H1','SERVICEABLE',now()),
('20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000000','WP08-UAT-H2','SERVICEABLE',now());
INSERT INTO "BorrowRequest" (id,"borrowerId","assetId",status,"fulfilledAt")
SELECT x.id,u.id,a.id,x.status::"BorrowRequestStatus",CASE WHEN x.status='FULFILLED' THEN now()-interval '14 days' END
FROM (VALUES
('30000000-0000-4000-8000-000000000001','borrower@example.test','WP08-UAT-L','FULFILLED'),
('30000000-0000-4000-8000-000000000002','borrower@example.test','WP08-UAT-C','PENDING'),
('30000000-0000-4000-8000-000000000003','borrower-b@example.test','WP08-UAT-C','PENDING'),
('30000000-0000-4000-8000-000000000004','borrower@example.test','WP08-UAT-R','PENDING'),
('30000000-0000-4000-8000-000000000005','borrower@example.test','WP08-UAT-H1','FULFILLED'),
('30000000-0000-4000-8000-000000000006','borrower-b@example.test','WP08-UAT-H2','FULFILLED')
) AS x(id,email,code,status) JOIN "User" u ON u."normalizedEmail"=x.email JOIN "Asset" a ON a."assetCode"=x.code;
INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt","returnedAt","returnedById")
SELECT x.loan_id,r.id,r."assetId",r."borrowerId",c.id,now()-interval '14 days',
  CASE WHEN x.returned THEN now()-interval '5 days' END,
  CASE WHEN x.returned AND NOT x.historical_null THEN c.id END
FROM (VALUES
('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',false,false),
('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000005',true,true),
('40000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000006',true,false)
) AS x(loan_id,request_id,returned,historical_null)
JOIN "BorrowRequest" r ON r.id=x.request_id JOIN "User" c ON c."normalizedEmail"='custodian@example.test';
DO $$ BEGIN
  IF (SELECT count(*) FROM "Asset" WHERE "assetCode" LIKE 'WP08-UAT-%') <> 7
     OR (SELECT count(*) FROM "BorrowRequest" WHERE "assetId"='20000000-0000-4000-8000-000000000004' AND status='PENDING') <> 2
     OR (SELECT count(*) FROM "BorrowRequest" WHERE "assetId"='20000000-0000-4000-8000-000000000005' AND status='PENDING') <> 1
     OR (SELECT count(*) FROM "Loan" WHERE "assetId"='20000000-0000-4000-8000-000000000003' AND "returnedAt" IS NULL) <> 1
     OR (SELECT count(*) FROM "Loan" WHERE id='40000000-0000-4000-8000-000000000002' AND "returnedAt" IS NOT NULL AND "returnedById" IS NULL) <> 1
     OR (SELECT count(*) FROM "Loan" WHERE id='40000000-0000-4000-8000-000000000003' AND "returnedAt" IS NOT NULL AND "returnedById" IS NOT NULL) <> 1
     OR (SELECT count(*) FROM "Asset" a WHERE a."assetCode" IN ('WP08-UAT-S','WP08-UAT-C','WP08-UAT-R') AND a.serviceability='SERVICEABLE' AND NOT EXISTS (SELECT 1 FROM "Loan" l WHERE l."assetId"=a.id AND l."returnedAt" IS NULL)) <> 3
     OR (SELECT count(*) FROM "Asset" WHERE "assetCode"='WP08-UAT-M' AND serviceability='MAINTENANCE') <> 1
  THEN RAISE EXCEPTION 'UAT fixture precondition failed'; END IF;
END $$;
COMMIT;
SELECT a."assetCode",a.serviceability,
  count(l.id) FILTER (WHERE l."returnedAt" IS NULL) AS active_loans,
  (SELECT count(*) FROM "BorrowRequest" r WHERE r."assetId"=a.id AND r.status='PENDING') AS pending_requests
FROM "Asset" a LEFT JOIN "Loan" l ON l."assetId"=a.id
WHERE a."assetCode" LIKE 'WP08-UAT-%' GROUP BY a.id ORDER BY a."assetCode";
