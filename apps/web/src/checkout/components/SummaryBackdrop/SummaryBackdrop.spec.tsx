import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './SummaryBackdrop.stories';

const { Default, Paying, ThreeInstallments, LongContent, WithError } = composeStories(stories);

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
