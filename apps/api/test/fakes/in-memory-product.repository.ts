import { Product } from '../../src/product/domain/product';
import type {
  PageRequest,
  PageResult,
  ProductRepository,
} from '../../src/product/domain/product-repository';

export class InMemoryProductRepository implements ProductRepository {
  private nextFailure: Error | null = null;

  constructor(private readonly products: Product[] = []) {}

  failNextWith(error: Error): void {
    this.nextFailure = error;
  }

  async findPage({ page, limit }: PageRequest): Promise<PageResult<Product>> {
    this.throwIfFailing();
    const sorted = [...this.products].sort(
      (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
    );
    const start = (page - 1) * limit;
    return { items: sorted.slice(start, start + limit), total: sorted.length };
  }

  async findById(id: string): Promise<Product | null> {
    this.throwIfFailing();
    return this.products.find((p) => p.id === id) ?? null;
  }

  private throwIfFailing(): void {
    if (this.nextFailure) {
      const error = this.nextFailure;
      this.nextFailure = null;
      throw error;
    }
  }
}
