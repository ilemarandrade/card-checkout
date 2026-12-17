import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { ProductStockResponse } from './dto/product-stock.response';
import { ProductResponse } from './dto/product.response';
import { PaginationQuery } from '../../shared/interfaces/http/dto/pagination.query';
import { unwrapOrThrow } from '../../shared/interfaces/http/errors/result-to-http';
import { Paginated } from '../../shared/interfaces/http/response/paginated';
import {
  ApiEnvelopeError,
  ApiEnvelopeOk,
  ApiEnvelopePaginated,
} from '../../shared/interfaces/http/swagger/api-envelope.decorators';
import {
  commonErrorExamples,
  productErrorExamples,
  productExamples,
} from '../../shared/interfaces/http/swagger/swagger-examples';
import { uuidPipe } from '../../shared/interfaces/http/validation';
import { GetProductStock } from '../application/get-product-stock.use-case';
import { GetProduct } from '../application/get-product.use-case';
import { ListProducts } from '../application/list-products.use-case';

const ID_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'Identificador del producto.',
  example: productExamples.product.id,
};

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProducts,
    private readonly getProduct: GetProduct,
    private readonly getProductStock: GetProductStock,
  ) {}

  @Get()
  @ApiOperation({
    operationId: 'Products_list',
    summary: 'Lista el catálogo',
    description: 'Productos ordenados por nombre, con paginación en `meta.pagination`.',
  })
  @ApiEnvelopePaginated(ProductResponse, productExamples.productsPage, productExamples.emptyPage)
  @ApiEnvelopeError(400, { invalidPagination: productErrorExamples.invalidPagination })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  async list(@Query() query: PaginationQuery): Promise<Paginated<ProductResponse>> {
    const page = unwrapOrThrow(
      await this.listProducts.execute({ page: query.page, limit: query.limit }),
    );
    return new Paginated(page.items.map(ProductResponse.from), {
      page: page.page,
      limit: page.limit,
      total: page.total,
      totalPages: page.totalPages,
      hasNext: page.hasNext,
    });
  }

  @Get(':id')
  @ApiOperation({ operationId: 'Products_get', summary: 'Consulta un producto' })
  @ApiParam(ID_PARAM)
  @ApiEnvelopeOk(ProductResponse, productExamples.product)
  @ApiEnvelopeError(400, { invalidId: productErrorExamples.invalidId })
  @ApiEnvelopeError(404, { productNotFound: productErrorExamples.productNotFound })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  async get(@Param('id', uuidPipe) id: string): Promise<ProductResponse> {
    return ProductResponse.from(unwrapOrThrow(await this.getProduct.execute(id)));
  }

  @Get(':id/stock')
  @ApiTags('Stock')
  @ApiOperation({ operationId: 'Stock_get', summary: 'Consulta el stock de un producto' })
  @ApiParam(ID_PARAM)
  @ApiEnvelopeOk(ProductStockResponse, productExamples.productStock)
  @ApiEnvelopeError(400, { invalidId: productErrorExamples.invalidId })
  @ApiEnvelopeError(404, { productNotFound: productErrorExamples.productNotFound })
  @ApiEnvelopeError(429, { rateLimited: commonErrorExamples.rateLimited })
  @ApiEnvelopeError(500, { internalError: commonErrorExamples.internalError })
  async stock(@Param('id', uuidPipe) id: string): Promise<ProductStockResponse> {
    return ProductStockResponse.from(unwrapOrThrow(await this.getProductStock.execute(id)));
  }
}
