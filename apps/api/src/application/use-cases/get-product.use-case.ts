import type { Product } from '../../domain/entities/product';
import { type DomainError, productNotFound } from '../../domain/errors/domain-error';
import type { ProductRepository } from '../../domain/ports/product-repository';
import { type Result, err, ok } from '../../domain/shared/result';

export class GetProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<Product, DomainError>> {
    const product = await this.products.findById(id);
    return product ? ok(product) : err(productNotFound(id));
  }
}
