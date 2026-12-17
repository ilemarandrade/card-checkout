import { type DomainError, productNotFound } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';
import type { Product } from '../domain/product';
import type { ProductRepository } from '../domain/product-repository';

export class GetProduct {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): Promise<Result<Product, DomainError>> {
    const product = await this.products.findById(id);
    return product ? ok(product) : err(productNotFound(id));
  }
}
