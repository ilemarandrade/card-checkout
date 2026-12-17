import type { Product } from '../entities/product';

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
