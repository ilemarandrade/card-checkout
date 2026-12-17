import type { RepositoryFactory } from '../../shared/domain/repository-factory';
export interface StockRepository {
  /** Atomic: decrements only if there is enough stock. False when there is not. */
  reserve(productId: string, qty: number): Promise<boolean>;
  release(productId: string, qty: number): Promise<void>;
}

export const STOCK_REPOSITORY = Symbol('StockRepository');

export type StockRepositoryFactory = RepositoryFactory<StockRepository>;
export const STOCK_REPOSITORY_FACTORY = Symbol('StockRepositoryFactory');
