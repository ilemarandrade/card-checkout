import {
  type DomainError,
  invalidTransition,
  validationError,
} from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'CANCELLED';

export interface DeliveryProps {
  id: string;
  transactionId: string;
  customerId: string;
  addressLine: string;
  city: string;
  region: string;
  status: DeliveryStatus;
}

export class Delivery {
  readonly id: string;
  readonly transactionId: string;
  readonly customerId: string;
  readonly addressLine: string;
  readonly city: string;
  readonly region: string;
  readonly status: DeliveryStatus;

  private constructor(props: DeliveryProps) {
    this.id = props.id;
    this.transactionId = props.transactionId;
    this.customerId = props.customerId;
    this.addressLine = props.addressLine;
    this.city = props.city;
    this.region = props.region;
    this.status = props.status;
  }

  static create(props: DeliveryProps): Result<Delivery, DomainError> {
    const addressLine = props.addressLine.trim();
    const city = props.city.trim();
    const region = props.region.trim();
    for (const [field, value] of Object.entries({ addressLine, city, region })) {
      if (value.length === 0) return err(validationError(`${field} is required`, { field }));
    }
    return ok(new Delivery({ ...props, addressLine, city, region }));
  }

  assign(): Result<Delivery, DomainError> {
    return this.moveTo('ASSIGNED');
  }

  cancel(): Result<Delivery, DomainError> {
    return this.moveTo('CANCELLED');
  }

  private moveTo(status: DeliveryStatus): Result<Delivery, DomainError> {
    if (this.status !== 'PENDING') return err(invalidTransition('Delivery', this.status, status));
    return ok(new Delivery({ ...this, status }));
  }
}
