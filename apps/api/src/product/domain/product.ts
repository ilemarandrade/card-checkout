import { type DomainError, validationError } from '../../shared/domain/domain-error';
import { Money } from '../../shared/domain/money';
import { type Result, err, ok } from '../../shared/domain/result';

export interface ProductProps {
  id: string;
  name: string;
  description: string;
  priceInCents: number;
  currency: 'COP';
  stock: number;
  imageUrl: string;
}

const NAME_MAX = 120;

export class Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priceInCents: number;
  readonly currency: 'COP';
  readonly stock: number;
  readonly imageUrl: string;

  private constructor(props: ProductProps) {
    this.id = props.id;
    this.name = props.name;
    this.description = props.description;
    this.priceInCents = props.priceInCents;
    this.currency = props.currency;
    this.stock = props.stock;
    this.imageUrl = props.imageUrl;
  }

  static create(props: ProductProps): Result<Product, DomainError> {
    const name = props.name.trim();
    if (name.length === 0 || name.length > NAME_MAX) {
      return err(validationError(`name must have 1 to ${NAME_MAX} characters`, { field: 'name' }));
    }
    const price = Money.ofCents(props.priceInCents);
    if (!price.ok) return err(price.error);
    if (!Number.isInteger(props.stock) || props.stock < 0) {
      return err(validationError('stock must be a non-negative integer', { field: 'stock' }));
    }
    if (props.imageUrl.length === 0) {
      return err(validationError('imageUrl is required', { field: 'imageUrl' }));
    }
    if (props.currency !== 'COP') {
      return err(validationError('currency must be COP', { field: 'currency' }));
    }
    return ok(new Product({ ...props, name, priceInCents: price.value.cents }));
  }
}
