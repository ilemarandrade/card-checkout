import { ApiError } from '@/shared/api/api-error';

import { createTransaction, getTransaction, type CreateTransactionBody } from './transaction-api';
import { envelope, errorEnvelope } from '../../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../../test/fake-adapter';
import { transactionDto } from '../../../test/transaction-fixtures';

const handler = jest.fn();
const body = { productId: 'p1', quantity: 2 } as CreateTransactionBody;

function fail(status: number, code: string, data: unknown) {
  handler.mockImplementation((c) =>
    respond(c, status, { ...errorEnvelope(status, code, 'Mensaje.'), data }),
  );
}

describe('createTransaction', () => {
  useFakeAdapter(handler);

  it('posts the body with the Idempotency-Key and returns created on 201', async () => {
    handler.mockImplementation((c) => respond(c, 201, envelope(transactionDto, { status: 201 })));
    expect(await createTransaction(body, 'key-1')).toEqual({
      kind: 'created',
      transaction: transactionDto,
    });
    const config = handler.mock.calls[0][0];
    expect(config.url).toBe('/transactions');
    expect(config.headers.get('Idempotency-Key')).toBe('key-1');
    expect(JSON.parse(config.data)).toEqual(body);
  });

  it('returns replayed on 200', async () => {
    handler.mockImplementation((c) => respond(c, 200, envelope(transactionDto)));
    expect((await createTransaction(body, 'k')).kind).toBe('replayed');
  });

  it('turns a 502 with transactionId into pending-unknown', async () => {
    fail(502, 'PAYMENT_PROVIDER_UNAVAILABLE', { transactionId: 'tx-9' });
    expect(await createTransaction(body, 'k')).toEqual({
      kind: 'pending-unknown',
      transactionId: 'tx-9',
    });
  });

  it('turns a 422 with transactionId into rejected', async () => {
    fail(422, 'PAYMENT_REJECTED', { transactionId: 'tx-8' });
    expect(await createTransaction(body, 'k')).toEqual({
      kind: 'rejected',
      transactionId: 'tx-8',
    });
  });

  it.each([
    [502, 'PAYMENT_PROVIDER_UNAVAILABLE', null],
    [422, 'PAYMENT_REJECTED', null],
    [409, 'OUT_OF_STOCK', { transactionId: 'tx-1' }],
  ])('throws ApiError for %s without a usable transactionId (%s)', async (status, code, data) => {
    fail(status, code, data);
    await expect(createTransaction(body, 'k')).rejects.toMatchObject({ status, code });
    await expect(createTransaction(body, 'k')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('getTransaction', () => {
  useFakeAdapter(handler);

  it('gets the transaction by id and returns its view', async () => {
    handler.mockImplementation((c) => respond(c, 200, envelope(transactionDto)));
    expect(await getTransaction('tx-1')).toEqual(transactionDto);
    expect(handler.mock.calls.at(-1)?.[0].url).toBe('/transactions/tx-1');
  });

  it('throws ApiError on 404', async () => {
    fail(404, 'TRANSACTION_NOT_FOUND', { transactionId: 'tx-1' });
    await expect(getTransaction('tx-1')).rejects.toMatchObject({ status: 404 });
  });
});
