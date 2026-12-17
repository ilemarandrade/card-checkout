import { screen } from '@testing-library/react';

import { App } from './App';
import { renderWithProviders } from '../test/render-with-providers';
import { readyState } from '../test/transaction-fixtures';

function renderAt(path: string) {
  return renderWithProviders(<App />, { route: path });
}

describe('App', () => {
  it('shows the main landmark and the product screen on /', () => {
    renderAt('/');
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Producto' })).toBeInTheDocument();
  });

  it('shows the summary screen on /checkout/summary with a saved card', () => {
    renderWithProviders(<App />, { route: '/checkout/summary', preloadedState: readyState() });
    expect(screen.getByRole('heading', { name: 'Resumen del pago' })).toBeInTheDocument();
  });

  it('redirects /checkout/summary to / without cardMeta', () => {
    renderAt('/checkout/summary');
    expect(screen.getByRole('heading', { name: 'Producto' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resumen del pago' })).not.toBeInTheDocument();
  });

  it('redirects /checkout/summary to / without productId', () => {
    const state = readyState();
    renderWithProviders(<App />, {
      route: '/checkout/summary',
      preloadedState: { ...state, checkout: { ...state.checkout, productId: null } },
    });
    expect(screen.getByRole('heading', { name: 'Producto' })).toBeInTheDocument();
  });

  it('shows the result screen on /checkout/result', () => {
    renderAt('/checkout/result');
    expect(
      screen.getByRole('heading', { name: 'Resultado de la transacción' }),
    ).toBeInTheDocument();
  });

  it('redirects unknown routes to the product screen', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Producto' })).toBeInTheDocument();
  });
});
