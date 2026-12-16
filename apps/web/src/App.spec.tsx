import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { App } from './App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('shows the main landmark and the product screen on /', () => {
    renderAt('/');
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Producto' })).toBeInTheDocument();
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

  it('redirects unknown routes to the product screen', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Producto' })).toBeInTheDocument();
  });
});
