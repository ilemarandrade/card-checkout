import { type DomainError, productNotFound } from '../../domain/errors/domain-error';
import type { ProductRepository } from '../../domain/ports/product-repository';
import { type Result, err, ok } from '../../domain/shared/result';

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
