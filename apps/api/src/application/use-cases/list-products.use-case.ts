import type { Product } from '../../domain/entities/product';
import type { ProductRepository } from '../../domain/ports/product-repository';
import { type Result, ok } from '../../domain/shared/result';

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
