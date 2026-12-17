import { type Result, ok } from '../../shared/domain/result';
import type { Product } from '../domain/product';
import type { ProductRepository } from '../domain/product-repository';

export interface ListProductsQuery {
  page: number;
  limit: number;
}

export interface ProductPage {
  items: Product[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export class ListProducts {
  constructor(private readonly products: ProductRepository) {}

  async execute({ page, limit }: ListProductsQuery): Promise<Result<ProductPage, never>> {
    const { items, total } = await this.products.findPage({ page, limit });
    const totalPages = Math.ceil(total / limit);
    return ok({ items, page, limit, total, totalPages, hasNext: page < totalPages });
  }
}
