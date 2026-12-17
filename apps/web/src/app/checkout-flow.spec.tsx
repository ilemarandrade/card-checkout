import { fireEvent, screen, waitFor, within } from '@testing-library/react';

import * as providerClient from '@/checkout/api/payment-provider-client';

import { envelope, errorEnvelope } from '../../test/api-fixtures';
import { checkoutConfig } from '../../test/checkout-fixtures';
import { respond, useFakeAdapter } from '../../test/fake-adapter';
import { renderWithProviders } from '../../test/render-with-providers';
import { product, readyState, transactionDto } from '../../test/transaction-fixtures';
import { App } from '../App';

jest.mock('@/checkout/api/payment-provider-client', () => ({
  tokenizeCard: jest.fn(),
  TokenizationError: class TokenizationError extends Error {},
}));

const tokenize = providerClient.tokenizeCard as jest.Mock;
const handler = jest.fn();

/** Stock the list answers with: 5 first, 3 once the purchase was made. */
let stock = 5;
let finalStatus: 'APPROVED' | 'DECLINED' = 'APPROVED';
let createFails: ReturnType<typeof errorEnvelope> | null = null;

const callsTo = (url: string) => handler.mock.calls.filter(([config]) => config.url === url);

const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

async function fillAndContinue() {
  fireEvent.click(await screen.findByRole('button', { name: 'Aumentar cantidad' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' }));
  await screen.findByLabelText('Número de tarjeta');
  type('Número de tarjeta', '4242424242424242');
  type('Nombre en la tarjeta', 'Ana Pérez');
  type('Vence', '1240');
  type('CVC', '123');
  type('Nombre completo', 'Ana Pérez Gómez');
  type('Correo electrónico', 'ana@example.com');
  type('Celular', '3001234567');
  type('Dirección', 'Calle 1 # 2-3');
  type('Ciudad', 'Bogotá');
  type('Departamento', 'Cundinamarca');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
  return screen.findByRole('dialog', { name: 'Resumen de tu compra' });
}

describe('checkout flow (store and routes real, services mocked)', () => {
  useFakeAdapter((config) => handler(config));

  beforeEach(() => {
    localStorage.clear();
    stock = 5;
    finalStatus = 'APPROVED';
    createFails = null;
    handler.mockReset();
    tokenize.mockReset().mockResolvedValue({ token: 'tok_1', brand: 'VISA', last4: '4242' });
    handler.mockImplementation((config) => {
      const { url, method } = config;
      if (url === '/products') {
        const pagination = { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false };
        return respond(config, 200, envelope([{ ...product, stock }], { pagination }));
      }
      if (url === '/checkout/config') return respond(config, 200, envelope(checkoutConfig));
      if (url === '/transactions' && method === 'post') {
        if (createFails) return respond(config, createFails.status, createFails);
        return respond(config, 201, envelope({ ...transactionDto, status: 'PENDING' }));
      }
      if (url?.startsWith('/transactions/')) {
        if (finalStatus === 'APPROVED') stock = 3;
        return respond(config, 200, envelope({ ...transactionDto, status: finalStatus }));
      }
      return respond(config, 404, errorEnvelope(404, 'NOT_FOUND', 'No encontrado.'));
    });
  });

  it('pays and returns to the product with the stock discounted and the toast', async () => {
    const { store } = renderWithProviders(<App />);
    expect(await screen.findByText('5 disponibles')).toBeInTheDocument();

    const summary = await fillAndContinue();
    expect(within(summary).getAllByText('$ 113.000').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /^Pagar/ }));

    expect(await screen.findByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(callsTo('/products')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Volver al producto' }));
    expect(await screen.findByText('Últimas 3 unidades')).toBeInTheDocument();
    expect(callsTo('/products')).toHaveLength(2);
    expect(screen.getByText('Compra confirmada. El stock ya se actualizó.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Productos' })).toBeInTheDocument();
    expect(store.getState().transaction.status).toBe('IDLE');
    expect(store.getState().checkout.productId).toBeNull();
    expect(JSON.stringify({ ...localStorage })).not.toContain('4242424242424242');
  });

  it('resumes the polling of a persisted RESULT + PENDING after a refresh', async () => {
    const ready = readyState();
    renderWithProviders(<App />, {
      route: '/checkout/result',
      preloadedState: {
        ...ready,
        checkout: { ...ready.checkout, step: 'RESULT' },
        transaction: {
          id: 'tx-1',
          status: 'PENDING',
          reference: 'REF-1',
          error: null,
          submitting: false,
          totalInCents: 11300000,
          createdAt: '2026-12-17T10:00:00.000Z',
          polling: false,
          pollingTimedOut: false,
        },
      },
    });
    expect(
      screen.getByRole('heading', { name: 'Estamos confirmando tu pago' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(callsTo('/transactions/tx-1').length).toBeGreaterThanOrEqual(1);
  });

  it('on OUT_OF_STOCK shows "No hay stock suficiente" and goes back to the product', async () => {
    createFails = errorEnvelope(409, 'OUT_OF_STOCK', 'No hay stock suficiente.');
    renderWithProviders(<App />);
    await screen.findByText('5 disponibles');
    await fillAndContinue();
    stock = 1;
    fireEvent.click(screen.getByRole('button', { name: /^Pagar/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay stock suficiente');
    expect(await screen.findByText('Última unidad')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Productos' })).toBeInTheDocument();
  });

  it('after a DECLINED payment "Usar otra tarjeta" reopens the modal with the delivery filled in', async () => {
    finalStatus = 'DECLINED';
    renderWithProviders(<App />);
    await screen.findByText('5 disponibles');
    await fillAndContinue();
    fireEvent.click(screen.getByRole('button', { name: /^Pagar/ }));
    expect(await screen.findByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Usar otra tarjeta' }));
    expect(await screen.findByRole('dialog', { name: 'Paga con tarjeta' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Dirección')).toHaveValue('Calle 1 # 2-3'));
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Bogotá');
    expect(screen.queryByText('Compra confirmada. El stock ya se actualizó.')).toBeNull();
  });
});
