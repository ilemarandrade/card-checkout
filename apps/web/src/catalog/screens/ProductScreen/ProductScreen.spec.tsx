import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router-dom';

import type { ProductDto } from '@/catalog/api/catalog-api';
import type { Pagination } from '@/shared/api/api-response';

import { ProductScreen } from './ProductScreen';
import { envelope, errorEnvelope } from '../../../../test/api-fixtures';
import { checkoutConfig } from '../../../../test/checkout-fixtures';
import { networkError, respond, useFakeAdapter } from '../../../../test/fake-adapter';
import { renderWithProviders } from '../../../../test/render-with-providers';

function product(n: number, stock = 5): ProductDto {
  return {
    id: `id-${n}`,
    name: `Producto ${n}`,
    description: 'Descripción',
    priceInCents: 1_000_000 + n,
    currency: 'COP',
    stock,
    imageUrl: `/images/products/p${n}.webp`,
  };
}

const items = (from: number, count = 10) =>
  Array.from({ length: count }, (_, i) => product(from + i));
const pagination = (page: number, hasNext: boolean): Pagination => ({
  page,
  limit: 10,
  total: 20,
  totalPages: 2,
  hasNext,
});

const handler = jest.fn();

describe('ProductScreen', () => {
  useFakeAdapter(handler);
  beforeEach(() => handler.mockReset());

  it('shows a spinner while the request is pending', () => {
    handler.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<ProductScreen />);
    expect(screen.getByRole('heading', { name: 'Productos' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Cargando productos' })).toBeInTheDocument();
  });

  it('renders a card per product with its stock state and only the first image eager', async () => {
    handler.mockImplementation((config) =>
      respond(
        config,
        200,
        envelope([product(1, 10), product(2, 2), product(3, 0)], {
          pagination: pagination(1, false),
        }),
      ),
    );
    renderWithProviders(<ProductScreen />);
    expect(await screen.findAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('10 disponibles')).toBeInTheDocument();
    expect(screen.getByText('Últimas 2 unidades')).toBeInTheDocument();
    expect(screen.getByText('Agotado')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Pagar con tarjeta de crédito' });
    expect(buttons[2]).toBeDisabled();
    const images = screen.getAllByRole('img');
    expect(images.map((img) => img.getAttribute('loading'))).toEqual(['eager', 'lazy', 'lazy']);
    expect(screen.queryByRole('button', { name: 'Ver más productos' })).not.toBeInTheDocument();
  });

  it('starts the checkout with the product and quantity, opens the modal and restores the step on close', async () => {
    handler.mockImplementation((config) =>
      config.url === '/checkout/config'
        ? respond(config, 200, envelope(checkoutConfig))
        : respond(config, 200, envelope(items(1, 1), { pagination: pagination(1, false) })),
    );
    const { store } = renderWithProviders(<ProductScreen />);
    const pay = await screen.findByRole('button', { name: 'Pagar con tarjeta de crédito' });
    fireEvent.click(pay);
    expect(screen.getByRole('dialog', { name: 'Paga con tarjeta' })).toBeInTheDocument();
    expect(store.getState().checkout).toMatchObject({ productId: 'id-1', step: 'PAYMENT_FORM' });
    expect(await screen.findByLabelText('Número de tarjeta')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.getState().checkout.step).toBe('PRODUCT');
  });

  it('loads the next page with "Ver más productos" and hides it on the last page', async () => {
    handler.mockImplementation((config) => {
      const n = config.params.page as number;
      return respond(
        config,
        200,
        envelope(items((n - 1) * 10 + 1), { pagination: pagination(n, n === 1) }),
      );
    });
    renderWithProviders(<ProductScreen />);
    expect(await screen.findAllByRole('article')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Ver más productos' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(20));
    expect(screen.queryByRole('button', { name: 'Ver más productos' })).not.toBeInTheDocument();
  });

  it('keeps the list, shows the error and retries the next page when "Ver más" fails', async () => {
    let failNext = true;
    handler.mockImplementation((config) => {
      const n = config.params.page as number;
      if (n === 2 && failNext) {
        return respond(config, 500, errorEnvelope(500, 'INTERNAL_ERROR', 'Algo salió mal.'));
      }
      return respond(
        config,
        200,
        envelope(items((n - 1) * 10 + 1), { pagination: pagination(n, n === 1) }),
      );
    });
    renderWithProviders(<ProductScreen />);
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Ver más productos' }));
    expect(await screen.findByText('Algo salió mal.')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(10);
    failNext = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(20));
    expect(screen.queryByText('Algo salió mal.')).not.toBeInTheDocument();
  });

  it('shows the error on a 500 and recovers on retry', async () => {
    handler.mockImplementationOnce((config) =>
      respond(config, 500, errorEnvelope(500, 'INTERNAL_ERROR', 'Error interno del servidor.')),
    );
    handler.mockImplementation((config) =>
      respond(config, 200, envelope(items(1, 3), { pagination: pagination(1, false) })),
    );
    renderWithProviders(<ProductScreen />);
    expect(await screen.findByText('No pudimos cargar los productos')).toBeInTheDocument();
    expect(screen.getByText('Error interno del servidor.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByRole('article')).toHaveLength(3);
  });

  it('shows the offline message instead of an endless spinner', async () => {
    handler.mockImplementation((config) => {
      throw networkError(config);
    });
    renderWithProviders(<ProductScreen />);
    expect(
      await screen.findByText('Sin conexión. Revisa tu internet e intenta de nuevo.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows the empty state for an empty list', async () => {
    handler.mockImplementation((config) =>
      respond(config, 200, envelope([], { pagination: pagination(1, false) })),
    );
    renderWithProviders(<ProductScreen />);
    expect(await screen.findByText('No hay productos disponibles')).toBeInTheDocument();
  });

  it('does not refetch when the catalog is already loaded', () => {
    renderWithProviders(<ProductScreen />, {
      preloadedState: {
        catalog: {
          items: items(1, 2),
          pagination: pagination(1, false),
          status: 'succeeded',
          error: null,
          purchaseToast: false,
        },
      },
    });
    expect(handler).not.toHaveBeenCalled();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('shows the stock notice once and clears it from the history entry', async () => {
    handler.mockImplementation((config) =>
      respond(config, 200, envelope(items(1, 1), { pagination: pagination(1, false) })),
    );
    const { unmount } = renderWithProviders(<ProductScreen />, {
      routeState: { notice: 'No hay stock suficiente' },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('No hay stock suficiente');
    await screen.findAllByRole('article');
    unmount();
    // A refresh or "back" lands on the cleared entry: same route, no state.
    renderWithProviders(<ProductScreen />);
    await screen.findAllByRole('article');
    expect(screen.queryByText('No hay stock suficiente')).not.toBeInTheDocument();
  });

  it('replaces the location state so the notice is gone from the router', async () => {
    handler.mockImplementation((config) =>
      respond(config, 200, envelope(items(1, 1), { pagination: pagination(1, false) })),
    );
    function Probe() {
      return <span data-testid="state">{JSON.stringify(useLocation().state)}</span>;
    }
    renderWithProviders(
      <>
        <ProductScreen />
        <Probe />
      </>,
      { routeState: { notice: 'No hay stock suficiente' } },
    );
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('null'));
    expect(screen.getByRole('alert')).toHaveTextContent('No hay stock suficiente');
  });

  it('shows the purchase toast and turns it off after 5 s', async () => {
    handler.mockImplementation((config) =>
      respond(config, 200, envelope(items(1, 1), { pagination: pagination(1, false) })),
    );
    jest.useFakeTimers();
    const { store } = renderWithProviders(<ProductScreen />, {
      preloadedState: {
        catalog: {
          items: items(1, 1),
          pagination: pagination(1, false),
          status: 'succeeded',
          error: null,
          purchaseToast: true,
        },
      },
    });
    try {
      expect(screen.getByText('Compra confirmada. El stock ya se actualizó.')).toBeInTheDocument();
      act(() => jest.advanceTimersByTime(4999));
      expect(screen.getByText(/Compra confirmada/)).toBeInTheDocument();
      act(() => jest.advanceTimersByTime(1));
      expect(screen.queryByText(/Compra confirmada/)).not.toBeInTheDocument();
      expect(store.getState().catalog.purchaseToast).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows no toast by default', () => {
    renderWithProviders(<ProductScreen />, {
      preloadedState: {
        catalog: {
          items: items(1, 1),
          pagination: pagination(1, false),
          status: 'succeeded',
          error: null,
          purchaseToast: false,
        },
      },
    });
    expect(screen.queryByText(/Compra confirmada/)).not.toBeInTheDocument();
  });
});
