import { GetDelivery } from './get-delivery.use-case';
import { InMemoryDeliveryRepository } from '../../../test/fakes/in-memory-delivery.repository';
import { Delivery } from '../domain/delivery';

describe('GetDelivery', () => {
  it('returns the delivery without the customer id', async () => {
    const repo = new InMemoryDeliveryRepository();
    const created = Delivery.create({
      id: 'd1',
      transactionId: 't1',
      customerId: 'c1',
      addressLine: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      status: 'PENDING',
    });
    if (!created.ok) throw new Error('invalid fixture');
    await repo.save(created.value);

    const r = await new GetDelivery(repo).execute('d1');
    expect(r).toEqual({
      ok: true,
      value: {
        id: 'd1',
        transactionId: 't1',
        addressLine: 'Calle 1 # 2-3',
        city: 'Bogotá',
        region: 'Cundinamarca',
        status: 'PENDING',
      },
    });
  });

  it('returns DELIVERY_NOT_FOUND with the deliveryId when missing', async () => {
    const r = await new GetDelivery(new InMemoryDeliveryRepository()).execute('missing');
    expect(!r.ok && r.error.code).toBe('DELIVERY_NOT_FOUND');
    expect(!r.ok && r.error.details?.deliveryId).toBe('missing');
  });
});
