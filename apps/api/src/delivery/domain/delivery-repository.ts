import type { Delivery } from './delivery';
import type { RepositoryFactory } from '../../shared/domain/repository-factory';

export interface DeliveryRepository {
  findById(id: string): Promise<Delivery | null>;
  findByTransactionId(transactionId: string): Promise<Delivery | null>;
  save(delivery: Delivery): Promise<void>;
}

export const DELIVERY_REPOSITORY = Symbol('DeliveryRepository');

export type DeliveryRepositoryFactory = RepositoryFactory<DeliveryRepository>;
export const DELIVERY_REPOSITORY_FACTORY = Symbol('DeliveryRepositoryFactory');
