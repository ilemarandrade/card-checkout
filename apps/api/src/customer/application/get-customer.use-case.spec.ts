import { GetCustomer } from './get-customer.use-case';
import { InMemoryCustomerRepository } from '../../../test/fakes/in-memory-customer.repository';
import { SequentialIdGenerator } from '../../../test/fakes/sequential-id-generator';
import { Customer } from '../domain/customer';

function makeCustomer(): Customer {
  const r = Customer.create({
    id: 'c1',
    fullName: 'Ana Pérez',
    email: 'ana@mail.com',
    phone: '3001234567',
  });
  if (!r.ok) throw new Error('invalid fixture');
  return r.value;
}

describe('GetCustomer', () => {
  it('returns the masked email and only the last 4 digits of the phone', async () => {
    const repo = new InMemoryCustomerRepository(new SequentialIdGenerator(), [makeCustomer()]);
    const r = await new GetCustomer(repo).execute('c1');
    expect(r).toEqual({
      ok: true,
      value: { id: 'c1', fullName: 'Ana Pérez', email: 'a**@mail.com', phoneLast4: '4567' },
    });
  });

  it('returns CUSTOMER_NOT_FOUND with the customerId when missing', async () => {
    const r = await new GetCustomer(
      new InMemoryCustomerRepository(new SequentialIdGenerator()),
    ).execute('missing');
    expect(!r.ok && r.error.code).toBe('CUSTOMER_NOT_FOUND');
    expect(!r.ok && r.error.details?.customerId).toBe('missing');
  });
});
