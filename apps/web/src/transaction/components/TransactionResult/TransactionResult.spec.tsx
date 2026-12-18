import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './TransactionResult.stories';

const { Approved, Declined, Voided, Error, Pending, PendingTimedOut, LongContent, WithoutDetails } =
  composeStories(stories);

describe('TransactionResult', () => {
  it('shows the approved variant without the use-another-card button', () => {
    render(<Approved />);
    expect(screen.getByRole('heading', { name: '¡Pago aprobado!' })).toBeInTheDocument();
    expect(screen.getByText('Tu pedido está confirmado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver al producto' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usar otra tarjeta' })).not.toBeInTheDocument();
  });

  it('shows the declined variant and calls onUseAnotherCard', () => {
    const onUseAnotherCard = jest.fn();
    render(<Declined onUseAnotherCard={onUseAnotherCard} />);
    expect(screen.getByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();
    expect(screen.getByText('Motivo: La entidad financiera rechazó el pago.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Usar otra tarjeta' }));
    expect(onUseAnotherCard).toHaveBeenCalledTimes(1);
  });

  it('shows the voided reason with the use-another-card button', () => {
    render(<Voided />);
    expect(screen.getByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();
    expect(screen.getByText('Motivo: El pago fue anulado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Usar otra tarjeta' })).toBeInTheDocument();
  });

  it('shows the error variant', () => {
    render(<Error />);
    expect(
      screen.getByRole('heading', { name: 'No pudimos procesar el pago' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ocurrió un error inesperado. Intenta de nuevo en unos minutos.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usar otra tarjeta' })).not.toBeInTheDocument();
    expect(screen.queryByText('Referencia')).not.toBeInTheDocument();
    expect(screen.queryByText('Monto')).not.toBeInTheDocument();
  });

  it('shows pending with a spinner and no back button', () => {
    render(<Pending />);
    expect(
      screen.getByRole('heading', { name: 'Estamos confirmando tu pago' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Esto puede tardar unos segundos. No cierres esta ventana.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Confirmando el pago' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('Referencia')).not.toBeInTheDocument();
  });

  it('shows the reference, amount and Colombian date', () => {
    render(<PendingTimedOut />);
    expect(screen.getByRole('heading', { name: 'Pago en verificación' })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Tu pago sigue en revisión. Guarda esta referencia para consultarlo más tarde:',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Referencia')).toBeInTheDocument();
    expect(screen.getByText('CC-20261217-AB12CD')).toBeInTheDocument();
    expect(screen.getByText('Monto')).toBeInTheDocument();
    expect(screen.getByText(/\$\s199\.900/)).toBeInTheDocument();
    expect(screen.getByText('Fecha')).toBeInTheDocument();
    expect(screen.getByText(/17\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/9:30/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver al producto' })).toBeInTheDocument();
  });

  it('is a page with the "Resultado" brand bar, with no step, extra title or fixed foot', () => {
    render(<Approved />);
    expect(screen.getByText('Resultado')).toBeInTheDocument();
    expect(screen.queryByText(/Paso/)).not.toBeInTheDocument();
    expect(screen.queryByText('Resultado del pago')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('¡Pago aprobado!');
  });

  it('puts the actions full width inside the content, the retry one secondary', () => {
    render(<Declined />);
    const back = screen.getByRole('button', { name: 'Volver al producto' });
    const retry = screen.getByRole('button', { name: 'Usar otra tarjeta' });
    expect(back).toHaveClass('w-full');
    expect(retry).toHaveClass('w-full');
    expect(back.parentElement).toBe(retry.parentElement);
  });

  it('marks the section busy only while waiting for the confirmation', () => {
    const { container, rerender } = render(<Pending />);
    expect(container.querySelector('section')).toHaveAttribute('aria-busy', 'true');
    rerender(<PendingTimedOut />);
    expect(container.querySelector('section')).not.toHaveAttribute('aria-busy');
  });

  it('calls onBack', () => {
    const onBack = jest.fn();
    render(<Approved onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: 'Volver al producto' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('focuses the title on mount', () => {
    render(<Approved />);
    expect(screen.getByRole('heading', { name: '¡Pago aprobado!' })).toHaveFocus();
  });

  it('moves the focus to the new title when the variant changes', () => {
    const { rerender } = render(<Pending />);
    rerender(<Approved />);
    expect(screen.getByRole('heading', { name: '¡Pago aprobado!' })).toHaveFocus();
  });

  it('renders long references without breaking', () => {
    render(<LongContent />);
    const reference = screen.getByText(/CC-REFERENCIA-MUY-LARGA/);
    expect(reference).toBeInTheDocument();
    expect(reference).toHaveClass('font-code');
  });

  it('picks the icon per status', () => {
    const icon = (container: HTMLElement) =>
      container.querySelector('[data-icon]')?.getAttribute('data-icon');
    expect(icon(render(<Approved />).container)).toBe('check');
    expect(icon(render(<Declined />).container)).toBe('close');
    expect(icon(render(<Error />).container)).toBe('alert');
    expect(icon(render(<PendingTimedOut />).container)).toBe('clock');
  });

  it('omits the whole detail when the API gave no reference, amount or date', () => {
    render(<WithoutDetails />);
    expect(screen.getByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();
    expect(screen.queryByText('Referencia')).not.toBeInTheDocument();
    expect(screen.queryByText('Monto')).not.toBeInTheDocument();
    expect(screen.queryByText('Fecha')).not.toBeInTheDocument();
  });

  it('omits only the rows whose value is missing', () => {
    render(<Approved reference={null} createdAt={null} />);
    expect(screen.queryByText('Referencia')).not.toBeInTheDocument();
    expect(screen.queryByText('Fecha')).not.toBeInTheDocument();
    expect(screen.getByText('Monto')).toBeInTheDocument();
  });
});
