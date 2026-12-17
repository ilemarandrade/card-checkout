import type { Delivery as DeliveryRow, Prisma } from '@prisma/client';

import { Delivery } from '../domain/delivery';
import type { DeliveryRepository, DeliveryRepositoryFactory } from '../domain/delivery-repository';

function toDomainDelivery(row: DeliveryRow): Delivery {
  const result = Delivery.create({
    id: row.id,
    transactionId: row.transactionId,
    customerId: row.customerId,
    addressLine: row.addressLine,
    city: row.city,
    region: row.region,
    status: row.status,
  });
  if (!result.ok) throw new Error(`Corrupt delivery row ${row.id}`);
  return result.value;
}

export class PrismaDeliveryRepository implements DeliveryRepository {
  constructor(private readonly db: Prisma.TransactionClient) {}

  async findById(id: string): Promise<Delivery | null> {
    const row = await this.db.delivery.findUnique({ where: { id } });
    return row ? toDomainDelivery(row) : null;
  }

  async findByTransactionId(transactionId: string): Promise<Delivery | null> {
    const row = await this.db.delivery.findUnique({ where: { transactionId } });
    return row ? toDomainDelivery(row) : null;
  }

  /** Creates the row; on an existing one only the status changes. */
  async save(delivery: Delivery): Promise<void> {
    const { id, transactionId, customerId, addressLine, city, region, status } = delivery;
    await this.db.delivery.upsert({
      where: { id },
      create: { id, transactionId, customerId, addressLine, city, region, status },
      update: { status },
    });
  }
}

export const createPrismaDeliveryRepository: DeliveryRepositoryFactory = (context) =>
  new PrismaDeliveryRepository(context as Prisma.TransactionClient);
