import { Customer } from './customer';

describe('Customer', () => {
  const base = { id: 'c1', fullName: ' Ana Pérez ', email: 'ana@example.com', phone: '3001234567' };

  it('creates a customer trimming the name', () => {
    const r = Customer.create(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.fullName).toBe('Ana Pérez');
  });

  it.each([
    ['fullName', { fullName: '  ' }],
    ['email', { email: 'nope' }],
    ['phone', { phone: '12345' }],
  ])('rejects invalid %s', (field, overrides) => {
    const r = Customer.create({ ...base, ...overrides });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.details).toEqual({ field });
  });
});
