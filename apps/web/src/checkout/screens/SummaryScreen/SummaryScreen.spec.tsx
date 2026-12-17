import { fireEvent, screen, waitFor } from '@testing-library/react';

import { AppRoutes } from '@/app/router';

import { envelope, errorEnvelope } from '../../../../test/api-fixtures';
import { checkoutConfig } from '../../../../test/checkout-fixtures';
import { respond, useFakeAdapter } from '../../../../test/fake-adapter';
import { renderWithProviders } from '../../../../test/render-with-providers';
import { product, readyState, transactionDto } from '../../../../test/transaction-fixtures';

const handler = jest.fn();
const pagination = { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false };
const payButton = () => screen.getByRole('button', { name: /^Pagar/ });
const postCalls = () => handler.mock.calls.filter(([config]) => config.method === 'post');

function renderSummary(preloadedState: Parameters<typeof renderWithProviders>[1] = {}) {
  return renderWithProviders(<AppRoutes />, {
    route: '/checkout/summary',
    preloadedState: readyState(),
    ...preloadedState,
  });
}

describe('SummaryScreen', () => {
  useFakeAdapter(handler);
  beforeEach(() => {
    handler.mockReset();
    handler.mockImplementation((config) => {
      if (config.url === '/transactions') {
        return respond(config, 201, envelope(transactionDto, { status: 201 }));
      }
      if (config.url === '/checkout/config') return respond(config, 200, envelope(checkoutConfig));
      if (config.url === '/products') {
        return respond(config, 200, envelope([product], { pagination }));
      }
      return respond(config, 200, envelope(product));
    });
  });

  it('shows the four amounts and the total on the pay button', () => {
    renderSummary();
    expect(screen.getByText('Producto × 2')).toBeInTheDocument();
    expect(screen.getByText('$ 100.000')).toBeInTheDocument();
    expect(screen.getByText('$ 3.000')).toBeInTheDocument();
    expect(screen.getByText('$ 10.000')).toBeInTheDocument();
    expect(screen.getAllByText('$ 113.000')).toHaveLength(1);
    expect(payButton()).toHaveTextContent('Pagar $ 113.000');
    expect(screen.getByText('•••• 4242')).toBeInTheDocument();
  });

  it('calls createTransaction once on a double click and goes to the result on 201', async () => {
    renderSummary();
    fireEvent.click(payButton());
    expect(screen.getByRole('button', { name: /Procesando pago/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Procesando pago/ }));
    expect(
      await screen.findByRole('heading', { name: 'Resultado de la transacción' }),
    ).toBeVisible();
    expect(postCalls()).toHaveLength(1);
  });

  it.each([
    ['replayed (200)', 200, envelope(transactionDto)],
    [
      'pending-unknown (502)',
      502,
      { ...errorEnvelope(502, 'PAYMENT_PROVIDER_UNAVAILABLE', 'x'), data: { transactionId: 't' } },
    ],
    [
      'rejected (422)',
      422,
      { ...errorEnvelope(422, 'PAYMENT_REJECTED', 'x'), data: { transactionId: 't' } },
    ],
  ])('goes to the result on %s', async (_name, status, body) => {
    handler.mockImplementation((config) => respond(config, status, body));
    renderSummary();
    fireEvent.click(payButton());
    expect(
      await screen.findByRole('heading', { name: 'Resultado de la transacción' }),
    ).toBeVisible();
  });

  it('on 409 OUT_OF_STOCK shows the notice, returns to the list and reloads it', async () => {
    handler.mockImplementation((config) =>
      config.url === '/transactions'
        ? respond(config, 409, errorEnvelope(409, 'OUT_OF_STOCK', 'Sin stock.'))
        : respond(config, 200, envelope([product], { pagination })),
    );
    const { store } = renderSummary();
    fireEvent.click(payButton());
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('No hay stock suficiente');
    await waitFor(() =>
      expect(handler.mock.calls.some(([config]) => config.url === '/products')).toBe(true),
    );
    expect(store.getState().checkout.step).toBe('PRODUCT');
  });

  it('on a 500 shows the error and a second pay reuses the same Idempotency-Key', async () => {
    handler.mockImplementationOnce((config) =>
      respond(config, 500, errorEnvelope(500, 'INTERNAL_ERROR', 'Error.')),
    );
    renderSummary();
    fireEvent.click(payButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos procesar el pago. Intenta de nuevo.',
    );
    expect(payButton()).toBeEnabled();
    fireEvent.click(payButton());
    expect(
      await screen.findByRole('heading', { name: 'Resultado de la transacción' }),
    ).toBeVisible();
    const keys = postCalls().map(([config]) => config.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  it('after a refresh (no catalog, no config) it shows a spinner, fetches both and shows the amounts', async () => {
    const state = readyState();
    renderSummary({
      preloadedState: {
        ...state,
        catalog: { items: [], pagination: null, status: 'idle', error: null },
        checkout: { ...state.checkout, config: null, configStatus: 'idle' },
      },
    });
    expect(screen.getByRole('status', { name: 'Cargando el resumen' })).toBeInTheDocument();
    expect(await screen.findByText('Producto × 2')).toBeInTheDocument();
    expect(payButton()).toHaveTextContent('Pagar $ 113.000');
    const urls = handler.mock.calls.map(([config]) => config.url);
    expect(urls).toEqual(expect.arrayContaining(['/products/p1', '/checkout/config']));
  });

  it('offers a retry when the product cannot be loaded', async () => {
    const state = readyState();
    handler.mockImplementationOnce((config) =>
      respond(config, 500, errorEnvelope(500, 'INTERNAL_ERROR', 'Error.')),
    );
    renderSummary({
      preloadedState: {
        ...state,
        catalog: { items: [], pagination: null, status: 'idle', error: null },
      },
    });
    expect(await screen.findByText('No pudimos cargar el resumen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Producto × 2')).toBeInTheDocument();
  });

  it('"Editar datos" returns to the list with the sheet open and the delivery prefilled', async () => {
    const { store } = renderSummary();
    fireEvent.click(screen.getAllByRole('button', { name: 'Editar datos' })[0]!);
    expect(await screen.findByRole('dialog', { name: 'Paga con tarjeta' })).toBeInTheDocument();
    expect(store.getState().checkout.step).toBe('PAYMENT_FORM');
    expect(await screen.findByLabelText('Dirección')).toHaveValue('Calle 1 # 2-3');
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('');
  });
});
