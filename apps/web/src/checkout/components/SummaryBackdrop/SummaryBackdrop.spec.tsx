import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './SummaryBackdrop.stories';

const { Default, Paying, ThreeInstallments, LongContent, WithError, WithCustomer } =
  composeStories(stories);

describe('SummaryBackdrop', () => {
  it('shows the step, the breakdown and the pay button with the total', () => {
    render(<Default />);
    expect(screen.getByRole('dialog', { name: 'Resumen de tu compra' })).toBeInTheDocument();
    expect(screen.getByText('Paso 2 de 2')).toBeInTheDocument();
    expect(screen.getByText('Audífonos inalámbricos Aura × 1')).toBeInTheDocument();
    expect(screen.getByText('Tarifa base')).toBeInTheDocument();
    expect(screen.getByText('Tarifa de envío')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Pagar \$\s199\.900$/ })).toBeEnabled();
    expect(
      screen.getByText('Pago protegido. No guardamos los datos de tu tarjeta.'),
    ).toBeInTheDocument();
  });

  it('shows the masked card with the brand and singular installments', () => {
    render(<Default />);
    expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument();
    expect(screen.getByText('•••• 4242')).toBeInTheDocument();
    expect(screen.getByText('· 1 cuota')).toBeInTheDocument();
  });

  it('shows the payment error and keeps the pay button enabled', () => {
    render(<WithError />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No pudimos procesar el pago. Intenta de nuevo.',
    );
    expect(screen.getByRole('button', { name: /^Pagar/ })).toBeEnabled();
  });

  it('uses the plural for more than one installment', () => {
    render(<ThreeInstallments />);
    expect(screen.getByText('· 3 cuotas')).toBeInTheDocument();
  });

  it('shows the delivery address, city and department', () => {
    render(<Default />);
    expect(screen.getByText(/Calle 72 # 10-34/)).toBeInTheDocument();
    expect(screen.getByText(/Bogotá, Cundinamarca/)).toBeInTheDocument();
  });

  it('shows the customer name, phone and email when the store has them', () => {
    render(<WithCustomer />);
    expect(screen.getByText('Ana María Pérez')).toBeInTheDocument();
    expect(screen.getByText(/3001234567/)).toBeInTheDocument();
    expect(screen.getByText(/ana@example.com/)).toBeInTheDocument();
  });

  it('omits the customer lines when there is no customer', () => {
    render(<Default />);
    expect(screen.queryByText(/ana@example.com/)).not.toBeInTheDocument();
  });

  it('is a modal dialog with a close button that calls onClose', () => {
    const onClose = jest.fn();
    render(<Default onClose={onClose} />);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders the given background behind the dialog', () => {
    render(<Default background={<p>Fondo de prueba</p>} />);
    expect(screen.getByText('Fondo de prueba')).toBeInTheDocument();
  });

  it('keeps the background inert and hidden so nothing behind can take focus', () => {
    const { container } = render(<Default background={<button type="button">Detrás</button>} />);
    const background = container.querySelector('[data-background]');
    expect(background).toHaveAttribute('inert');
    expect(background).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('button', { name: 'Detrás' })).not.toBeInTheDocument();
  });

  it('while paying blocks close, Escape and the backdrop', () => {
    const onClose = jest.fn();
    const { container } = render(<Paying onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(container.querySelector('[data-backdrop]')!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('unlocks the close button after a failed payment', () => {
    const onClose = jest.fn();
    render(<WithError onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onPay once per click and onEdit from each edit button', () => {
    const onPay = jest.fn();
    const onEdit = jest.fn();
    render(<Default onPay={onPay} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button', { name: /^Pagar/ }));
    expect(onPay).toHaveBeenCalledTimes(1);
    const edits = screen.getAllByRole('button', { name: 'Editar datos' });
    expect(edits).toHaveLength(2);
    fireEvent.click(edits[0]!);
    fireEvent.click(edits[1]!);
    expect(onEdit).toHaveBeenCalledTimes(2);
  });

  it('while paying disables pay (busy) and both edit buttons', () => {
    const onPay = jest.fn();
    const onEdit = jest.fn();
    render(<Paying onPay={onPay} onEdit={onEdit} />);
    const pay = screen.getByRole('button', { name: /Procesando pago…/ });
    expect(pay).toBeDisabled();
    expect(pay).toHaveAttribute('aria-busy', 'true');
    for (const edit of screen.getAllByRole('button', { name: 'Editar datos' })) {
      expect(edit).toBeDisabled();
      fireEvent.click(edit);
    }
    fireEvent.click(pay);
    expect(onPay).not.toHaveBeenCalled();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it('gives the product image dimensions, lazy loading and async decoding', () => {
    const { container } = render(<Default />);
    const images = container.querySelectorAll('img');
    expect(images.length).toBeGreaterThan(0);
    images.forEach((img) => {
      expect(img).toHaveAttribute('width');
      expect(img).toHaveAttribute('height');
      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img).toHaveAttribute('decoding', 'async');
    });
  });

  it('renders long content with the amounts unbroken', () => {
    render(<LongContent />);
    expect(screen.getByText(/Carrera 100/)).toBeInTheDocument();
    expect(screen.getByText(/Tumaco, Archipiélago/)).toBeInTheDocument();
  });
});
