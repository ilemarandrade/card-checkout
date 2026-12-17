import { type DomainError, validationError } from '../../shared/domain/domain-error';
import { type Result, err, ok } from '../../shared/domain/result';

export interface CustomerProps {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\d{10}$/;

export class Customer {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;

  private constructor(props: CustomerProps) {
    this.id = props.id;
    this.fullName = props.fullName;
    this.email = props.email;
    this.phone = props.phone;
  }

  static create(props: CustomerProps): Result<Customer, DomainError> {
    const fullName = props.fullName.trim();
    if (fullName.length === 0) {
      return err(validationError('fullName is required', { field: 'fullName' }));
    }
    if (!EMAIL.test(props.email)) {
      return err(validationError('email is invalid', { field: 'email' }));
    }
    if (!PHONE.test(props.phone)) {
      return err(validationError('phone must have 10 digits', { field: 'phone' }));
    }
    return ok(new Customer({ ...props, fullName }));
  }
}
