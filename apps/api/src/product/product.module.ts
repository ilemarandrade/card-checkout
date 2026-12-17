import { Module } from '@nestjs/common';

import { GetProductStock } from './application/get-product-stock.use-case';
import { GetProduct } from './application/get-product.use-case';
import { ListProducts } from './application/list-products.use-case';
import { PRODUCT_REPOSITORY, type ProductRepository } from './domain/product-repository';
import { PrismaProductRepository } from './infrastructure/prisma-product.repository';
import { ProductsController } from './interfaces/products.controller';
import { PersistenceModule } from '../shared/infrastructure/persistence/persistence.module';

const fromRepository = <T>(useCase: new (products: ProductRepository) => T) => ({
  useFactory: (products: ProductRepository): T => new useCase(products),
  inject: [PRODUCT_REPOSITORY],
});

@Module({
  imports: [PersistenceModule],
  controllers: [ProductsController],
  providers: [
    { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
    { provide: ListProducts, ...fromRepository(ListProducts) },
    { provide: GetProduct, ...fromRepository(GetProduct) },
    { provide: GetProductStock, ...fromRepository(GetProductStock) },
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class ProductModule {}
