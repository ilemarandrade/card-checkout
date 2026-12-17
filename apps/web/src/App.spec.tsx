import { screen } from '@testing-library/react';

import { createAppStore } from '@/app/store';

import { App } from './App';
import { envelope } from '../test/api-fixtures';
import { respond, useFakeAdapter } from '../test/fake-adapter';
import { renderWithProviders } from '../test/render-with-providers';
import { readyState } from '../test/transaction-fixtures';

function renderAt(path: string) {
  return renderWithProviders(<App />, { route: path });
}

describe('App', () => {
  useFakeAdapter((config) => respond(config, 200, envelope([])));

  it('shows the main landmark and the product screen on /', async () => {
    renderAt('/');
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument();
  });

  it('shows the summary screen on /checkout/summary with a saved card', () => {
    renderWithProviders(<App />, { route: '/checkout/summary', preloadedState: readyState() });
    expect(screen.getByRole('dialog', { name: 'Resumen de tu compra' })).toBeInTheDocument();
  });

  it('redirects /checkout/summary to / without cardMeta', async () => {
    renderAt('/checkout/summary');
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resumen del pago' })).not.toBeInTheDocument();
  });

  it('redirects /checkout/summary to / without productId', async () => {
    const state = readyState();
    renderWithProviders(<App />, {
      route: '/checkout/summary',
      preloadedState: { ...state, checkout: { ...state.checkout, productId: null } },
    });
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument();
  });

  it('shows the result screen on /checkout/result with a transaction', () => {
    const base = readyState();
    renderWithProviders(<App />, {
      route: '/checkout/result',
      preloadedState: {
        ...base,
        transaction: {
          ...createAppStore().getState().transaction,
          id: 'tx-1',
          status: 'APPROVED',
          reference: 'REF-1',
          totalInCents: 11300000,
          createdAt: '2026-12-17T10:00:00.000Z',
        },
      },
    });
    expect(screen.getByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
  });

  it('redirects /checkout/result to / without a transaction id', async () => {
    renderAt('/checkout/result');
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '¡Pago aprobado!' })).not.toBeInTheDocument();
  });

  it('redirects unknown routes to the product screen', async () => {
    renderAt('/nope');
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument();
  });
});
