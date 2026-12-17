import type { Delivery } from './delivery';

export interface DeliveryRepository {
  findById(id: string): Promise<Delivery | null>;
  findByTransactionId(transactionId: string): Promise<Delivery | null>;
  save(delivery: Delivery): Promise<void>;
}

export const DELIVERY_REPOSITORY = Symbol('DeliveryRepository');
