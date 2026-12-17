import { screen } from '@testing-library/react';

import { App } from './App';
import { envelope } from '../test/api-fixtures';
import { respond, useFakeAdapter } from '../test/fake-adapter';
import { renderWithProviders } from '../test/render-with-providers';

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

  it('shows the summary screen on /checkout/summary', () => {
    renderAt('/checkout/summary');
    expect(screen.getByRole('heading', { name: 'Resumen del pago' })).toBeInTheDocument();
  });

  it('shows the result screen on /checkout/result', () => {
    renderAt('/checkout/result');
    expect(
      screen.getByRole('heading', { name: 'Resultado de la transacción' }),
    ).toBeInTheDocument();
  });

  it('redirects unknown routes to the product screen', async () => {
    renderAt('/nope');
    expect(await screen.findByRole('heading', { name: 'Productos' })).toBeInTheDocument();
  });
});
