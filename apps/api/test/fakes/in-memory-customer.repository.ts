import { Customer } from '../../src/customer/domain/customer';
import type { CustomerRepository } from '../../src/customer/domain/customer-repository';
import type { IdGenerator } from '../../src/shared/domain/id-generator';

export class InMemoryCustomerRepository implements CustomerRepository {
  private items: Customer[];

  constructor(
    private readonly ids: IdGenerator,
    seed: Customer[] = [],
  ) {
    this.items = [...seed];
  }

  async findById(id: string): Promise<Customer | null> {
    return this.items.find((c) => c.id === id) ?? null;
  }

  async findByEmail(email: string): Promise<Customer | null> {
    return this.items.find((c) => c.email === email) ?? null;
  }

  async upsertByEmail(input: Omit<Customer, 'id'>): Promise<Customer> {
    const existing = this.items.find((c) => c.email === input.email);
    const result = Customer.create({ ...input, id: existing?.id ?? this.ids.uuid() });
    if (!result.ok) throw new Error(`invalid customer: ${result.error.message}`);
    this.items = existing
      ? this.items.map((c) => (c.id === existing.id ? result.value : c))
      : [...this.items, result.value];
    return result.value;
  }

  snapshot(): () => void {
    const saved = [...this.items];
    return () => {
      this.items = saved;
    };
  }
}
