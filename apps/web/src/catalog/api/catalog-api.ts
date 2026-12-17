import type { Pagination } from '@/shared/api/api-response';
import { getEnvelope } from '@/shared/api/get-envelope';

export const PAGE_SIZE = 10;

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
  const { data, meta } = await getEnvelope<ProductDto[]>('/products', {
    params: { page, limit },
  });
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
