import { hash } from 'argon2';

// Called only with the already verified, freshly migrated disposable database.
export async function createFixtures(db, password) {
  const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'borrower@example.test' } });
  const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: 'custodian@example.test' } });
  const second = await db.user.create({ data: { normalizedEmail: 'e2e-borrower-b@example.test', displayName: 'E2E Borrower B', role: 'BORROWER', passwordHash: await hash(password) } });
  const model = await db.equipmentModel.create({ data: { name: 'E2E Fixture Model', category: 'E2E' } });
  const assets = {};
  for (const [key, serviceability] of [['PENDING', 'SERVICEABLE'], ['ACTIVE', 'SERVICEABLE'], ['RETURNED', 'MAINTENANCE'], ['RETIRED', 'RETIRED']]) {
    assets[key] = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: `E2E-${key}`, serviceability } });
  }
  await db.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: assets.PENDING.id } });
  await db.borrowRequest.create({ data: { borrowerId: second.id, assetId: assets.PENDING.id } });
  const checkout = new Date('2026-01-01T00:00:00.000Z');
  const due = new Date('2026-01-08T00:00:00.000Z');
  for (const [key, owner] of [['ACTIVE', borrower], ['RETURNED', second]]) {
    const request = await db.borrowRequest.create({ data: { borrowerId: owner.id, assetId: assets[key].id, status: 'FULFILLED', fulfilledAt: checkout } });
    await db.loan.create({ data: { borrowRequestId: request.id, borrowerId: owner.id, assetId: assets[key].id, checkedOutById: custodian.id, checkedOutAt: checkout, dueAt: due, ...(key === 'RETURNED' ? { returnedAt: new Date('2026-01-09T00:00:00.000Z'), returnedById: null } : {}) } });
  }
  await db.session.create({ data: { userId: borrower.id, tokenHash: 'e'.repeat(64), createdAt: new Date('1999-01-01T00:00:00.000Z'), expiresAt: new Date('2000-01-01T00:00:00.000Z') } });
  const counts = await Promise.all([db.user.count(), db.asset.count(), db.borrowRequest.count(), db.loan.count(), db.loan.count({ where: { returnedAt: { not: null }, returnedById: null } }), db.session.count({ where: { expiresAt: { lt: new Date('2001-01-01T00:00:00.000Z') } } })]);
  if (counts.join(',') !== '3,6,4,2,1,1') throw new Error('Synthetic fixture verification failed');
  const competing = await db.borrowRequest.findMany({ where: { assetId: assets.PENDING.id, status: 'PENDING' } });
  const active = await db.loan.count({ where: { assetId: assets.ACTIVE.id, returnedAt: null } });
  if (competing.length !== 2 || new Set(competing.map(request => request.borrowerId)).size !== 2 || active !== 1 || assets.PENDING.serviceability !== 'SERVICEABLE' || assets.RETURNED.serviceability !== 'MAINTENANCE' || assets.RETIRED.serviceability !== 'RETIRED') throw new Error('Synthetic fixture relationship verification failed');
  console.log('Synthetic fixture verification: 3 users, 6 assets, 4 requests, 2 loans, 1 null attribution, 1 expired session');
}
