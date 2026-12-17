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
