import { PrismaClient } from '@prisma/client';

import { seedProducts } from '../product/infrastructure/seed';
import { resolveDatabaseUrl } from '../shared/infrastructure/config/database-url';

async function main(): Promise<void> {
  const prisma = new PrismaClient({
    datasources: { db: { url: resolveDatabaseUrl(process.env) } },
  });
  try {
    await seedProducts(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  process.stderr.write('Seed failed\n');
  process.exit(1);
});
