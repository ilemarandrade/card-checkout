import { Delivery, type DeliveryProps } from './delivery';

const base: DeliveryProps = {
  id: 'd1',
  transactionId: 't1',
  customerId: 'c1',
  addressLine: 'Calle 1 # 2-3',
  city: 'Bogotá',
  region: 'Cundinamarca',
  status: 'PENDING',
};

function make(overrides: Partial<DeliveryProps> = {}): Delivery {
  const r = Delivery.create({ ...base, ...overrides });
  if (!r.ok) throw new Error('invalid fixture');
  return r.value;
}

describe('Delivery', () => {
  it('assigns from PENDING returning a copy', () => {
    const d = make();
    const r = d.assign();
    expect(r.ok && r.value.status).toBe('ASSIGNED');
    expect(d.status).toBe('PENDING');
  });

  it('cancels from PENDING', () => {
    const r = make().cancel();
    expect(r.ok && r.value.status).toBe('CANCELLED');
  });

  it('rejects assign after cancel', () => {
    const cancelled = make().cancel();
    if (!cancelled.ok) throw new Error('unexpected');
    const r = cancelled.value.assign();
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('INVALID_TRANSITION');
  });

  it('rejects cancel after assign', () => {
    const r = make({ status: 'ASSIGNED' }).cancel();
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('INVALID_TRANSITION');
  });

  it.each(['addressLine', 'city', 'region'] as const)('rejects empty %s', (field) => {
    const r = Delivery.create({ ...base, [field]: ' ' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.details).toEqual({ field });
  });
});
