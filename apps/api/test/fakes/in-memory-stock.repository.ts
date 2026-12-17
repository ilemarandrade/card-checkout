import type { InMemoryProductRepository } from './in-memory-product.repository';
import type { StockRepository } from '../../src/transaction/domain/stock-repository';

/** Stock lives in `Product.stock`, so this fake mutates the product fake. */
export class InMemoryStockRepository implements StockRepository {
  constructor(private readonly products: InMemoryProductRepository) {}

  async reserve(productId: string, qty: number): Promise<boolean> {
    const product = this.products.peek(productId);
    if (!product || product.stock < qty) return false;
    this.products.replaceStock(product, product.stock - qty);
    return true;
  }

  async release(productId: string, qty: number): Promise<void> {
    const product = this.products.peek(productId);
    if (product) this.products.replaceStock(product, product.stock + qty);
  }
}
