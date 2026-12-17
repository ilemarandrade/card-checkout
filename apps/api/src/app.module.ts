import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { GetProductStock } from './application/use-cases/get-product-stock.use-case';
import { GetProduct } from './application/use-cases/get-product.use-case';
import { ListProducts } from './application/use-cases/list-products.use-case';
import { APP_CONFIG, parseEnv } from './infrastructure/config/env';
import { PrismaProductRepository } from './infrastructure/persistence/prisma/prisma-product.repository';
import { PrismaService } from './infrastructure/persistence/prisma/prisma.service';
import { HealthController } from './interfaces/http/health.controller';
import { ProductsController } from './interfaces/http/products.controller';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  controllers: [HealthController, ProductsController],
  providers: [
    { provide: APP_CONFIG, useFactory: () => parseEnv(process.env) },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    PrismaService,
    PrismaProductRepository,
    {
      provide: ListProducts,
      useFactory: (repo: PrismaProductRepository) => new ListProducts(repo),
      inject: [PrismaProductRepository],
    },
    {
      provide: GetProduct,
      useFactory: (repo: PrismaProductRepository) => new GetProduct(repo),
      inject: [PrismaProductRepository],
    },
    {
      provide: GetProductStock,
      useFactory: (repo: PrismaProductRepository) => new GetProductStock(repo),
      inject: [PrismaProductRepository],
    },
  ],
})
export class AppModule {}
