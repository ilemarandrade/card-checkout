import { type DomainError, deliveryNotFound } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';
import type { DeliveryStatus } from '../domain/delivery';
import type { DeliveryRepository } from '../domain/delivery-repository';

export interface DeliveryView {
  id: string;
  transactionId: string;
  addressLine: string;
  city: string;
  region: string;
  status: DeliveryStatus;
}

export class GetDelivery {
  constructor(private readonly deliveries: DeliveryRepository) {}

  async execute(id: string): Promise<Result<DeliveryView, DomainError>> {
    const delivery = await this.deliveries.findById(id);
    if (!delivery) return err(deliveryNotFound(id));
    return ok({
      id: delivery.id,
      transactionId: delivery.transactionId,
      addressLine: delivery.addressLine,
      city: delivery.city,
      region: delivery.region,
      status: delivery.status,
    });
  }
}
