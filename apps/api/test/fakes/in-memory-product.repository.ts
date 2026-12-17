import { Product } from '../../src/product/domain/product';
import type {
  PageRequest,
  PageResult,
  ProductRepository,
} from '../../src/product/domain/product-repository';

export class InMemoryProductRepository implements ProductRepository {
  private nextFailure: Error | null = null;

  private products: Product[];

  constructor(products: Product[] = []) {
    this.products = [...products];
  }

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

  /** Synchronous read used by the stock fake so reserve stays atomic. */
  peek(id: string): Product | undefined {
    return this.products.find((p) => p.id === id);
  }

  replaceStock(product: Product, stock: number): void {
    const next = Product.create({ ...product, stock });
    if (!next.ok) throw new Error(`invalid stock: ${next.error.message}`);
    this.products = this.products.map((p) => (p.id === product.id ? next.value : p));
  }

  snapshot(): () => void {
    const saved = [...this.products];
    return () => {
      this.products = saved;
    };
  }

  private throwIfFailing(): void {
    if (this.nextFailure) {
      const error = this.nextFailure;
      this.nextFailure = null;
      throw error;
    }
  }
}
