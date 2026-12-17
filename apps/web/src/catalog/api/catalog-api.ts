import type { ApiResponse, Pagination } from '@/shared/api/api-response';
import { httpClient } from '@/shared/api/http-client';

export const PAGE_SIZE = 10;

/** Product as the API returns it (mirrors `ProductResponse`). */
export interface ProductDto {
  id: string;
  name: string;
  description: string;
  priceInCents: number;
  currency: 'COP';
  stock: number;
  imageUrl: string;
}

export async function getProducts(
  page: number,
  limit = PAGE_SIZE,
): Promise<{ items: ProductDto[]; pagination: Pagination }> {
  const { data: body } = await httpClient.get<ApiResponse<ProductDto[]>>('/products', {
    params: { page, limit },
  });
  const { data, meta } = body;
  return {
    items: data,
    pagination: meta.pagination ?? {
      page,
      limit,
      total: data.length,
      totalPages: 1,
      hasNext: false,
    },
  };
}

export async function getProduct(id: string): Promise<ProductDto> {
  const { data: body } = await httpClient.get<ApiResponse<ProductDto>>(
    `/products/${encodeURIComponent(id)}`,
  );
  return body.data;
}
