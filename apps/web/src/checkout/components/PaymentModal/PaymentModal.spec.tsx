import { composeStories } from '@storybook/react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

import type { RootState } from '@/app/store';
import { ProductScreen } from '@/catalog';
import { ApiError } from '@/shared/api/api-error';

import * as stories from './PaymentModal.stories';
import { checkoutConfig } from '../../../../test/checkout-fixtures';
import { renderWithProviders } from '../../../../test/render-with-providers';
import * as checkoutApi from '../../api/checkout-api';
import * as providerClient from '../../api/payment-provider-client';
import type { CheckoutState } from '../../store/checkout.slice';

jest.mock('../../api/checkout-api', () => ({ getCheckoutConfig: jest.fn() }));
jest.mock('../../api/payment-provider-client', () => ({
  tokenizeCard: jest.fn(),
  TokenizationError: class TokenizationError extends Error {
    issue?: { field: string; message: string };
    constructor(message: string, _status: number, issue?: { field: string; message: string }) {
      super(message);
      this.issue = issue;
    }
  },
}));

const getConfig = checkoutApi.getCheckoutConfig as jest.Mock;
const tokenize = providerClient.tokenizeCard as jest.Mock;

const { Empty, Tokenizing, TokenizeFailed, Recovered, LoadingConfig, ConfigFailed, LongContent } =
  composeStories(stories);

const product = {
  id: 'prod-1',
  name: 'Audífonos Aura',
  description: 'Descripción',
  priceInCents: 18_990_000,
  currency: 'COP' as const,
  stock: 12,
  imageUrl: '/images/products/p1.webp',
};

const catalog: RootState['catalog'] = {
  items: [product],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false },
  status: 'succeeded',
  error: null,
  purchaseToast: false,
};

const emptyCheckout: CheckoutState = {
  step: 'PRODUCT',
  productId: null,
  quantity: 1,
  customer: null,
  delivery: null,
  cardMeta: null,
  acceptance: null,
  idempotencyKey: null,
  config: null,
  configStatus: 'idle',
  configError: null,
  tokenizeStatus: 'idle',
  tokenizeError: null,
};

function renderScreen(checkout: Partial<CheckoutState> = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<ProductScreen />} />
      <Route path="/checkout/summary" element={<h1>Resumen del pago</h1>} />
    </Routes>,
    { preloadedState: { catalog, checkout: { ...emptyCheckout, ...checkout } } },
  );
}

async function openModal() {
  const trigger = await screen.findByRole('button', { name: 'Pagar con tarjeta de crédito' });
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

function fillValidForm() {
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
}

beforeEach(() => {
  getConfig.mockReset().mockResolvedValue(checkoutConfig);
  tokenize.mockReset();
  localStorage.clear();
});

describe('PaymentModal from the product screen', () => {
  it('opens the dialog with the chosen quantity and loads the config', async () => {
    const { store } = renderScreen();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const plus = await screen.findByRole('button', { name: 'Aumentar cantidad' });
    fireEvent.click(plus);
    await openModal();
    expect(screen.getByRole('dialog', { name: 'Paga con tarjeta' })).toHaveAttribute(
      'aria-modal',
      'true',
    );
    expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument();
    expect(store.getState().checkout.quantity).toBe(2);
    expect(store.getState().checkout.step).toBe('PAYMENT_FORM');
    expect(await screen.findByLabelText('Número de tarjeta')).toBeInTheDocument();
    expect(getConfig).toHaveBeenCalledTimes(1);
  });

  it('closes with Esc, returns the step to PRODUCT and gives the focus back to the trigger', async () => {
    const { store } = renderScreen();
    const trigger = await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(store.getState().checkout.step).toBe('PRODUCT');
  });

  it('closes with the "Cerrar" button', async () => {
    renderScreen();
    await openModal();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('focuses the card number when the form is submitted empty', async () => {
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    await waitFor(() => expect(screen.getByLabelText('Número de tarjeta')).toHaveFocus());
  });

  it.each([
    ['Vence', '1220'],
    ['CVC', '12'],
  ])('focuses %s when it is the first invalid field', async (label, value) => {
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    type(label, value);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    await waitFor(() => expect(screen.getByLabelText(label)).toHaveFocus());
    expect(tokenize).not.toHaveBeenCalled();
  });

  it('shows "Campo obligatorio" and does not tokenize when the terms are not accepted', async () => {
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    const checkbox = screen.getByRole('checkbox');
    await waitFor(() => expect(checkbox).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText('Campo obligatorio')).toBeInTheDocument();
    expect(tokenize).not.toHaveBeenCalled();
  });

  it('tokenizes, navigates to the summary and keeps the card number out of the store and storage', async () => {
    tokenize.mockResolvedValue({ token: 'tok_1', brand: 'VISA', last4: '4242' });
    const { store } = renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    expect(await screen.findByRole('heading', { name: 'Resumen del pago' })).toBeInTheDocument();
    expect(tokenize).toHaveBeenCalledWith(
      expect.objectContaining({ number: '4242424242424242', cvc: '123' }),
    );
    const state = store.getState().checkout;
    expect(state.step).toBe('SUMMARY');
    expect(state.cardMeta).toMatchObject({ token: 'tok_1', last4: '4242' });
    const serialized = JSON.stringify(state) + JSON.stringify({ ...localStorage });
    expect(serialized).not.toContain('4242424242424242');
    expect(serialized).not.toContain('"cvc"');
  });

  it('shows the tokenization failure and offers "Reintentar"', async () => {
    tokenize.mockRejectedValueOnce(new Error('rechazada'));
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    expect(await screen.findByText('No pudimos validar tu tarjeta.')).toBeInTheDocument();
    expect(screen.getByText('Revisa los datos o intenta con otra tarjeta.')).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: 'Reintentar' });

    tokenize.mockResolvedValue({ token: 'tok_2', brand: 'VISA', last4: '4242' });
    fireEvent.click(retry);
    expect(await screen.findByRole('heading', { name: 'Resumen del pago' })).toBeInTheDocument();
  });

  it('names the field in the alert, marks it, focuses it and scrolls to the alert', async () => {
    const scroll = Element.prototype.scrollIntoView as jest.Mock;
    scroll.mockClear();
    tokenize.mockRejectedValueOnce(
      new providerClient.TokenizationError('x', 422, {
        field: 'holder',
        message: 'no debe contener menos de 5 caracteres',
      }),
    );
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    const label = await screen.findByText('Nombre en la tarjeta', { selector: 'strong' });
    const alert = label.closest('[role="alert"]') as HTMLElement;
    expect(within(alert).getByText('no debe contener menos de 5 caracteres')).toBeInTheDocument();
    expect(screen.queryByText('No pudimos validar tu tarjeta.')).not.toBeInTheDocument();
    const field = screen.getByLabelText('Nombre en la tarjeta');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();
    expect(scroll).toHaveBeenCalled();
  });

  it.each([
    ['Número de tarjeta', 'number'],
    ['Vence', 'expiry'],
    ['CVC', 'cvc'],
  ] as const)('puts the provider error on %s', async (label, field) => {
    tokenize.mockRejectedValueOnce(
      new providerClient.TokenizationError('x', 422, { field, message: 'Mensaje del proveedor' }),
    );
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    await waitFor(() => expect(screen.getByLabelText(label)).toHaveFocus());
    expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true');
  });

  it('does not show the previous failure when the modal is closed and opened again', async () => {
    tokenize.mockRejectedValueOnce(new Error('rechazada'));
    renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    await screen.findByText('No pudimos validar tu tarjeta.');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    expect(screen.queryByText('No pudimos validar tu tarjeta.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar al resumen' })).toBeInTheDocument();
  });

  it('ignores Esc and disables "Cerrar" while the card is being tokenized', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    tokenize.mockReturnValue(new Promise((r) => (resolve = r)));
    const { store } = renderScreen();
    await openModal();
    await screen.findByLabelText('Número de tarjeta');
    fillValidForm();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al resumen' }));
    await screen.findByRole('button', { name: /Validando tarjeta/ });
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDisabled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(store.getState().checkout.step).toBe('PAYMENT_FORM');
    resolve({ token: 'tok_1', brand: 'VISA', last4: '4242' });
    expect(await screen.findByRole('heading', { name: 'Resumen del pago' })).toBeInTheDocument();
  });

  it('reopens with the saved delivery, an empty card and the recovery notice', async () => {
    renderScreen({
      step: 'PAYMENT_FORM',
      productId: 'prod-1',
      customer: { fullName: 'Laura Gómez', email: 'laura@correo.co', phone: '3001234567' },
      delivery: { addressLine: 'Calle 72 # 10-34', city: 'Bogotá', region: 'Cundinamarca' },
    });
    expect(screen.getByRole('dialog', { name: 'Paga con tarjeta' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Dirección')).toHaveValue('Calle 72 # 10-34');
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Laura Gómez');
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('');
    expect(screen.getByLabelText('CVC')).toHaveValue('');
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByText('Recuperamos tus datos de entrega.')).toBeInTheDocument();
    expect(
      screen.getByText('Por seguridad, vuelve a ingresar los datos de la tarjeta.'),
    ).toBeInTheDocument();
  });
});

describe('PaymentModal stories', () => {
  it('links both documents safely in a new tab', () => {
    render(<Empty />);
    for (const name of ['términos y condiciones', 'tratamiento de mis datos personales']) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).toHaveAttribute('target', '_blank');
    }
    expect(screen.getByRole('link', { name: 'términos y condiciones' })).toHaveAttribute(
      'href',
      checkoutConfig.acceptance.acceptancePermalink,
    );
  });

  it('starts without recovery notice and with the checkbox unchecked', () => {
    render(<Empty />);
    expect(screen.queryByText('Recuperamos tus datos de entrega.')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Continuar al resumen' })).toBeEnabled();
  });

  it('locks fields and the button while tokenizing', () => {
    render(<Tokenizing />);
    expect(screen.getByLabelText('Número de tarjeta')).toBeDisabled();
    expect(screen.getByRole('checkbox')).toBeDisabled();
    const button = screen.getByRole('button', { name: /Validando tarjeta/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the failure alert from the store state', () => {
    render(<TokenizeFailed />);
    expect(
      within(screen.getByRole('alert')).getByText('No pudimos validar tu tarjeta.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('shows the recovery notice with the saved data', () => {
    render(<Recovered />);
    expect(screen.getByText('Recuperamos tus datos de entrega.')).toBeInTheDocument();
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Bogotá');
  });

  it('shows a spinner while the config loads and no footer button', () => {
    render(<LoadingConfig />);
    expect(screen.getByRole('status', { name: 'Cargando el pago' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continuar al resumen' })).not.toBeInTheDocument();
  });

  it('fetches the config when it is missing and shows the form once it arrives', async () => {
    renderScreen();
    await openModal();
    expect(screen.getByRole('status', { name: 'Cargando el pago' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Número de tarjeta')).toBeInTheDocument();
  });

  it('shows the config failure and retries', async () => {
    getConfig.mockRejectedValueOnce(
      new ApiError(502, 'Caído', 'PAYMENT_PROVIDER_UNAVAILABLE', 't'),
    );
    renderScreen();
    await openModal();
    expect(
      await screen.findByText('No pudimos cargar la configuración del pago'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByLabelText('Número de tarjeta')).toBeInTheDocument();
    expect(getConfig).toHaveBeenCalledTimes(2);
  });

  it('retry button of the failed-config story is available', () => {
    render(<ConfigFailed />);
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('keeps long saved values in the fields', () => {
    render(<LongContent />);
    expect(screen.getByLabelText('Departamento')).toHaveValue(
      'Archipiélago de San Andrés, Providencia y Santa Catalina',
    );
    expect(screen.getByLabelText('Nombre completo')).toHaveValue(
      'María de los Ángeles Fernández-Rodríguez de la Santísima Trinidad',
    );
  });
});
