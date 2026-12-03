import { createApp, finishApp, mountFrontend } from './app.ts';
import { e2eListenHost, readEnv } from './config/env.ts';
import { PrismaAuthStore, type PrismaAuthDatabase } from './modules/auth/auth.store.ts';
import type { PrismaClient as GeneratedPrismaClient } from '@prisma/client';
import { fileURLToPath } from 'node:url';
import { createShutdown } from './shutdown.ts';
import { PrismaBorrowingStore } from './modules/borrowing/borrowing.store.ts';
import { mountBorrowingRoutes } from './modules/borrowing/borrowing.routes.ts';
import { PrismaCatalogStore } from './modules/catalog/prisma-catalog.store.ts';
import { mountCatalogRoutes } from './modules/catalog/catalog.routes.ts';
import { PrismaCustodianStore } from './modules/custodian/custodian.store.ts';
import { mountCustodianRoutes } from './modules/custodian/custodian.routes.ts';

import { mountInventoryRoutes } from './modules/inventory/inventory.routes.ts';
import { PrismaInventoryStore } from './modules/inventory/inventory.store.ts';

async function main() {
  const env = readEnv();
  // Member 2 owns schema.prisma and prisma generate. A variable import keeps
  // the independent auth build possible before that generated client exists.
  const prismaPackage = '@prisma/client';
  const { PrismaClient } = await import(prismaPackage);
  const prisma = new PrismaClient();
  const db = prisma as PrismaAuthDatabase & { $connect(): Promise<void>; $disconnect(): Promise<void> };
  await db.$connect();
  const auth = createApp({ store: new PrismaAuthStore(db), origin: env.APP_ORIGIN,
    csrfSecret: env.CSRF_SECRET, secureCookies: env.NODE_ENV === 'production',
    ready: () => prisma.$queryRaw`SELECT 1` });
  mountBorrowingRoutes(auth, new PrismaBorrowingStore(prisma as GeneratedPrismaClient));
  mountCatalogRoutes(auth, new PrismaCatalogStore(prisma as GeneratedPrismaClient));
  mountCustodianRoutes(auth, new PrismaCustodianStore(prisma as GeneratedPrismaClient));
  mountInventoryRoutes(auth, new PrismaInventoryStore(prisma as GeneratedPrismaClient));
  mountFrontend(auth.app, fileURLToPath(new URL('../../frontend/dist/', import.meta.url)));
  // The E2E harness needs a loopback-only listener; production binding is unchanged.
  const app = finishApp(auth.app);
  const onListen = () => console.info(`BorrowBase listening on port ${env.PORT}`);
  const host = e2eListenHost(env.NODE_ENV, process.env.BORROWBASE_E2E_LOOPBACK);
  const server = host
    ? app.listen(env.PORT, host, onListen)
    : app.listen(env.PORT, onListen);
  const stop = createShutdown(server, () => db.$disconnect());
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
main().catch(() => {
  console.error('API startup failed. Check local configuration and Member 2\'s generated Prisma client, migrations and database connectivity. No fallback accounts or database are used.');
  process.exitCode = 1;
});
