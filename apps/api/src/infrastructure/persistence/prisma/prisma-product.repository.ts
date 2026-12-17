import { Injectable } from '@nestjs/common';

import { PrismaService } from './prisma.service';
import { toDomainProduct } from './product.mapper';
import type { Product } from '../../../domain/entities/product';
import type {
  PageRequest,
  PageResult,
  ProductRepository,
} from '../../../domain/ports/product-repository';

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
