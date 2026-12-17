import { act, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { App } from '@/App';
import { createAppStore, type RootState } from '@/app/store';
import type { TransactionStatus } from '@/transaction';

import { envelope } from '../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../test/fake-adapter';
import { renderWithProviders } from '../../test/render-with-providers';
import { readyState } from '../../test/transaction-fixtures';

const handler = jest.fn();
let go: (to: string | number) => void = () => undefined;

function Probe() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  go = (to) => (typeof to === 'number' ? navigate(to) : navigate(to));
  return <p data-testid="path">{pathname}</p>;
}

function stateWith(status: TransactionStatus): Partial<RootState> {
  const base = readyState();
  return {
    ...base,
    checkout: { ...base.checkout, step: 'RESULT' },
    transaction: { ...createAppStore().getState().transaction, id: 'tx-1', status },
  };
}

const productRequests = () =>
  handler.mock.calls.filter(([config]) => config.url === '/products').length;

function renderResult(status: TransactionStatus, strict = false) {
  const ui = (
    <>
      <App />
      <Probe />
    </>
  );
  return renderWithProviders(strict ? <StrictMode>{ui}</StrictMode> : ui, {
    route: '/checkout/result',
    preloadedState: stateWith(status),
  });
}

describe('useLeaveResultCleanup', () => {
  useFakeAdapter(handler);

  beforeEach(() => {
    handler.mockReset();
    handler.mockImplementation((config) => respond(config, 200, envelope([])));
  });

  it('does not clean on mount, even in StrictMode', () => {
    const { store } = renderResult('APPROVED', true);
    expect(screen.getByTestId('path')).toHaveTextContent('/checkout/result');
    expect(store.getState().transaction.id).toBe('tx-1');
    expect(productRequests()).toBe(0);
  });

  it('leaving with APPROVED cleans the store, turns the toast on, reloads products and lands on /', async () => {
    const { store } = renderResult('APPROVED', true);
    act(() => go('/checkout/summary'));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/));
    expect(store.getState().transaction.id).toBeNull();
    expect(store.getState().checkout.cardMeta).toBeNull();
    expect(store.getState().catalog.purchaseToast).toBe(true);
    await waitFor(() => expect(productRequests()).toBe(1));
  });

  it.each(['DECLINED', 'VOIDED', 'ERROR'] as const)(
    'leaving with %s cleans without the toast',
    async (status) => {
      const { store } = renderResult(status);
      act(() => go('/'));
      await waitFor(() => expect(store.getState().transaction.id).toBeNull());
      expect(store.getState().catalog.purchaseToast).toBe(false);
      expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/);
    },
  );

  it('leaving with PENDING does not clean', async () => {
    const { store } = renderResult('PENDING');
    act(() => go('/'));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/));
    expect(store.getState().transaction.id).toBe('tx-1');
    expect(store.getState().checkout.cardMeta).not.toBeNull();
    expect(store.getState().catalog.purchaseToast).toBe(false);
  });

  it('after cleaning, /checkout/result redirects to /', async () => {
    renderResult('DECLINED');
    act(() => go('/'));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/));
    act(() => go('/checkout/result'));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/));
  });

  it('going Back to the old result entry ends on / (the guard has no transaction)', async () => {
    renderResult('DECLINED');
    act(() => go('/checkout/summary'));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/));
    act(() => go(-1));
    expect(screen.getByTestId('path')).not.toHaveTextContent('/checkout/result');
  });
});
