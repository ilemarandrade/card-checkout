import { Injectable } from '@nestjs/common';

import { toDomainProduct } from './product.mapper';
import { PrismaService } from '../../shared/infrastructure/persistence/prisma.service';
import type { Product } from '../domain/product';
import type {
  PageRequest,
  PageResult,
  ProductRepository,
  ProductRepositoryFactory,
} from '../domain/product-repository';

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage({ page, limit }: PageRequest): Promise<PageResult<Product>> {
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count(),
    ]);
    return { items: rows.map(toDomainProduct), total };
  }

  async findById(id: string): Promise<Product | null> {
    const row = await this.prisma.product.findUnique({ where: { id } });
    return row ? toDomainProduct(row) : null;
  }
}

// A transaction client has no `$transaction`, which only `findPage` uses; the unit of work
// reads products by id.
export const createPrismaProductRepository: ProductRepositoryFactory = (context) =>
  new PrismaProductRepository(context as PrismaService);
