import type { ApiResponse } from '@/shared/api/api-response';
import { httpClient } from '@/shared/api/http-client';

/** Terms the buyer accepts, as `GET /checkout/config` returns them (mirrors `CheckoutConfigResponse`). */
export interface AcceptanceDto {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalDataAuthToken: string;
  personalDataPermalink: string;
}

/** Response of `GET /checkout/config` (mirrors `CheckoutConfigResponse`, amounts in COP cents). */
export interface CheckoutConfigDto {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  currency: 'COP';
  acceptance: AcceptanceDto;
}

export async function getCheckoutConfig(): Promise<CheckoutConfigDto> {
  const { data: body } = await httpClient.get<ApiResponse<CheckoutConfigDto>>('/checkout/config');
  return body.data;
}
