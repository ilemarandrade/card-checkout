import type { Product } from './product';
import type { RepositoryFactory } from '../../shared/domain/repository-factory';

export interface PageRequest {
  page: number;
  limit: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
}

export interface ProductRepository {
  findPage(request: PageRequest): Promise<PageResult<Product>>;
  findById(id: string): Promise<Product | null>;
}

/** Injection token of the port; other features import it to read products without knowing Prisma. */
export const PRODUCT_REPOSITORY = Symbol('ProductRepository');

export type ProductRepositoryFactory = RepositoryFactory<ProductRepository>;
export const PRODUCT_REPOSITORY_FACTORY = Symbol('ProductRepositoryFactory');
