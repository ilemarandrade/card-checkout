import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { AppRoutes } from '@/app/router';
import { submitPayment } from '@/transaction';

import { envelope, errorEnvelope } from '../../../../test/api-fixtures';
import { checkoutConfig } from '../../../../test/checkout-fixtures';
import { networkError, respond, useFakeAdapter } from '../../../../test/fake-adapter';
import { renderWithProviders } from '../../../../test/render-with-providers';
import { product, readyState, transactionDto } from '../../../../test/transaction-fixtures';

const handler = jest.fn();
const pagination = { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false };
const payButton = () => screen.getByRole('button', { name: /^Pagar/ });
// The real result screen follows: a pending payment confirms, a rejected one is an error.
const resultHeading = () =>
  screen.findByRole('heading', {
    name: /Estamos confirmando tu pago|No pudimos procesar el pago/,
  });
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
      if (config.url?.startsWith('/transactions/')) {
        return respond(config, 200, envelope(transactionDto));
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

  it('goes to the result on 201', async () => {
    renderSummary();
    fireEvent.click(payButton());
    expect(screen.getByRole('button', { name: /Procesando pago/ })).toBeDisabled();
    expect(await resultHeading()).toBeVisible();
    expect(postCalls()).toHaveLength(1);
  });

  it('sends a single request when two payments fire before the re-render', async () => {
    const { store } = renderSummary();
    let outcomes: string[] = [];
    await act(async () => {
      const first = store.dispatch(submitPayment());
      const second = store.dispatch(submitPayment());
      outcomes = await Promise.all([first, second]);
    });
    expect(postCalls()).toHaveLength(1);
    expect(outcomes).toEqual(['submitted', 'skipped']);
  });

  it.each([
    ['network error', undefined],
    ['400', 400],
    ['429', 429],
    ['409 IDEMPOTENCY_CONFLICT', 409],
    ['502 without transactionId', 502],
  ])('on %s shows the generic error and retries with the same key', async (_name, status) => {
    let calls = 0;
    handler.mockImplementation((config) => {
      if (config.url === '/transactions' && calls++ === 0) {
        if (status === undefined) throw networkError(config);
        return respond(config, status, errorEnvelope(status, 'SOME_ERROR', 'Falló.'));
      }
      return respond(config, 201, envelope(transactionDto, { status: 201 }));
    });
    renderSummary();
    fireEvent.click(payButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos procesar el pago. Intenta de nuevo.',
    );
    expect(payButton()).toBeEnabled();
    fireEvent.click(payButton());
    expect(await resultHeading()).toBeVisible();
    const keys = postCalls().map(([config]) => config.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it('offers a retry when the config cannot be loaded', async () => {
    const state = readyState();
    handler.mockImplementationOnce((config) =>
      respond(config, 500, errorEnvelope(500, 'INTERNAL_ERROR', 'Error.')),
    );
    renderSummary({
      preloadedState: {
        ...state,
        checkout: { ...state.checkout, config: null, configStatus: 'idle' },
      },
    });
    expect(await screen.findByText('No pudimos cargar el resumen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Producto × 2')).toBeInTheDocument();
    expect(payButton()).toHaveTextContent('Pagar $ 113.000');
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
    handler.mockImplementation((config) =>
      config.method === 'post'
        ? respond(config, status, body)
        : respond(config, 200, envelope(transactionDto)),
    );
    renderSummary();
    fireEvent.click(payButton());
    expect(await resultHeading()).toBeVisible();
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
    expect(await resultHeading()).toBeVisible();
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
        catalog: { items: [], pagination: null, status: 'idle', error: null, purchaseToast: false },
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
        catalog: { items: [], pagination: null, status: 'idle', error: null, purchaseToast: false },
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

  it('shows the customer data in the delivery box', () => {
    renderSummary();
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getByText(/3001234567/)).toBeInTheDocument();
    expect(screen.getByText(/ana@example.com/)).toBeInTheDocument();
  });

  it('shows the product page dimmed behind the dialog', () => {
    renderSummary();
    expect(screen.getByRole('dialog', { name: 'Resumen de tu compra' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Productos' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Productos', hidden: true })).toBeInTheDocument();
  });

  it('does not duplicate alerts or toasts from the page behind', () => {
    const state = readyState();
    renderSummary({
      preloadedState: { ...state, catalog: { ...state.catalog, purchaseToast: true } },
    });
    const background = document.querySelector('[data-background]');
    expect(background).toHaveAttribute('inert');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('"Cerrar" returns to the product list keeping the cart and the transaction untouched', async () => {
    const { store } = renderSummary();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const { checkout } = store.getState();
    expect(checkout.step).toBe('PRODUCT');
    expect(checkout.productId).toBe('p1');
    expect(checkout.quantity).toBe(2);
    expect(checkout.cardMeta).not.toBeNull();
  });

  it('blocks close, Escape and the backdrop while the payment is processing, then unlocks on error', async () => {
    let release: () => void = () => undefined;
    handler.mockImplementation(async (config) => {
      if (config.url === '/transactions') {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return respond(config, 500, errorEnvelope(500, 'INTERNAL_ERROR', 'Error.'));
      }
      return respond(config, 200, envelope([product], { pagination }));
    });
    const { container } = renderSummary();
    fireEvent.click(payButton());
    const close = await screen.findByRole('button', { name: 'Cerrar' });
    await waitFor(() => expect(close).toBeDisabled());
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(container.querySelector('[data-backdrop]')!);
    fireEvent.click(close);
    expect(screen.getByRole('dialog', { name: 'Resumen de tu compra' })).toBeInTheDocument();
    for (const edit of screen.getAllByRole('button', { name: 'Editar datos' })) {
      expect(edit).toBeDisabled();
    }
    await act(async () => {
      release();
    });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeVisible();
  });
});
