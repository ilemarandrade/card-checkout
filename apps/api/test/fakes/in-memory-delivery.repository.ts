import type { Delivery } from '../../src/delivery/domain/delivery';
import type { DeliveryRepository } from '../../src/delivery/domain/delivery-repository';

export class InMemoryDeliveryRepository implements DeliveryRepository {
  private items = new Map<string, Delivery>();

  async findById(id: string): Promise<Delivery | null> {
    return this.items.get(id) ?? null;
  }

  async findByTransactionId(transactionId: string): Promise<Delivery | null> {
    return [...this.items.values()].find((d) => d.transactionId === transactionId) ?? null;
  }

  async save(delivery: Delivery): Promise<void> {
    this.items.set(delivery.id, delivery);
  }

  snapshot(): () => void {
    const saved = new Map(this.items);
    return () => {
      this.items = saved;
    };
  }
}
