import { PrismaClient } from '@prisma/client';

import { resolveDatabaseUrl } from '../infrastructure/config/database-url';
import { seedProducts } from '../infrastructure/persistence/prisma/seed';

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
