import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';

import { ResultScreen } from './ResultScreen';
import { envelope } from '../../../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../../../test/fake-adapter';
import { renderWithProviders } from '../../../../test/render-with-providers';
import { readyState, transactionDto } from '../../../../test/transaction-fixtures';
import type { TransactionState } from '../../store/transaction.slice';

function Probe() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}

const base: TransactionState = {
  id: 'tx-1',
  status: 'APPROVED',
  reference: 'REF-1',
  error: null,
  submitting: false,
  totalInCents: 11300000,
  createdAt: '2026-12-17T10:00:00.000Z',
  polling: false,
  pollingTimedOut: false,
};

function renderResult(transaction: Partial<TransactionState>) {
  const ready = readyState();
  return renderWithProviders(
    <>
      <ResultScreen />
      <Probe />
    </>,
    {
      route: '/checkout/result',
      preloadedState: {
        ...ready,
        checkout: { ...ready.checkout, step: 'RESULT' },
        transaction: { ...base, ...transaction },
      },
    },
  );
}

const handler = jest.fn();

describe('ResultScreen', () => {
  useFakeAdapter(handler);
  beforeEach(() => {
    handler.mockReset();
    handler.mockImplementation((config) =>
      config.url?.startsWith('/transactions/')
        ? respond(config, 200, envelope({ ...transactionDto, status: 'APPROVED' }))
        : respond(config, 200, envelope([])),
    );
  });

  it('shows the stored result without calling the API when the status is final', () => {
    renderResult({});
    expect(screen.getByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(screen.getByText('REF-1')).toBeInTheDocument();
    expect(handler).not.toHaveBeenCalled();
  });

  it('starts polling when it is pending and nothing is polling, then shows the final status', async () => {
    renderResult({ status: 'PENDING' });
    expect(
      screen.getByRole('heading', { name: 'Estamos confirmando tu pago' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not start a second loop when one is already running', () => {
    renderResult({ status: 'PENDING', polling: true });
    expect(handler).not.toHaveBeenCalled();
  });

  it('does not poll again after giving up and shows the pending reference', () => {
    renderResult({ status: 'PENDING', pollingTimedOut: true });
    expect(screen.getByRole('heading', { name: 'Pago en verificación' })).toBeInTheDocument();
    expect(screen.getByText('REF-1')).toBeInTheDocument();
    expect(handler).not.toHaveBeenCalled();
  });

  it('"Volver al producto" empties the store, reloads the products and goes to /', async () => {
    const { store } = renderResult({});
    fireEvent.click(screen.getByRole('button', { name: 'Volver al producto' }));
    expect(screen.getByTestId('path')).toHaveTextContent('/');
    expect(store.getState().transaction.status).toBe('IDLE');
    expect(store.getState().checkout.productId).toBeNull();
    expect(store.getState().catalog.purchaseToast).toBe(true);
    await waitFor(() => expect(handler.mock.calls.some(([c]) => c.url === '/products')).toBe(true));
  });

  it('"Usar otra tarjeta" drops the transaction and keeps the delivery for the form', () => {
    const { store } = renderResult({ status: 'DECLINED' });
    fireEvent.click(screen.getByRole('button', { name: 'Usar otra tarjeta' }));
    expect(screen.getByTestId('path')).toHaveTextContent('/');
    const { transaction, checkout } = store.getState();
    expect(transaction.status).toBe('IDLE');
    expect(checkout.step).toBe('PAYMENT_FORM');
    expect(checkout.delivery).not.toBeNull();
    expect(handler).not.toHaveBeenCalled();
  });

  it('shows no invented reference, amount or date when the API gave none (502)', () => {
    renderResult({
      status: 'PENDING',
      pollingTimedOut: true,
      reference: null,
      totalInCents: null,
      createdAt: null,
    });
    expect(screen.getByRole('heading', { name: 'Pago en verificación' })).toBeInTheDocument();
    expect(screen.queryByText('Referencia')).not.toBeInTheDocument();
    expect(screen.queryByText('Monto')).not.toBeInTheDocument();
    expect(screen.queryByText('Fecha')).not.toBeInTheDocument();
  });

  it('renders nothing once the transaction was cleared', () => {
    renderResult({ id: null, status: 'IDLE' });
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
