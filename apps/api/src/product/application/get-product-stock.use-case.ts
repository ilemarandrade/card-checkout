import { type DomainError, productNotFound } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';
import type { ProductRepository } from '../domain/product-repository';

export interface ProductStock {
  productId: string;
  available: number;
}

export class GetProductStock {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<ProductStock, DomainError>> {
    const product = await this.products.findById(id);
    return product
      ? ok({ productId: product.id, available: product.stock })
      : err(productNotFound(id));
  }
}
