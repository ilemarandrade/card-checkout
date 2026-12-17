import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './CardForm.stories';

const {
  Empty,
  BrandDetected,
  UnsupportedBrand,
  WithErrors,
  InstallmentsChosen,
  Disabled,
  LongContent,
} = composeStories(stories);

const typeAndBlur = (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

describe('CardForm', () => {
  it('renders every field of the card', () => {
    render(<Empty />);
    expect(screen.getByLabelText('Número de tarjeta')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre en la tarjeta')).toBeInTheDocument();
    expect(screen.getByLabelText('Vence')).toBeInTheDocument();
    expect(screen.getByLabelText('CVC')).toBeInTheDocument();
    expect(screen.getByLabelText('Cuotas')).toBeInTheDocument();
    expect(screen.getByText('Elige 1, 3, 6 o 12 cuotas.')).toBeInTheDocument();
  });

  it('only offers 1, 3, 6 and 12 installments', () => {
    render(<Empty />);
    const values = screen
      .getAllByRole('option')
      .map((option) => (option as HTMLOptionElement).value);
    expect(values).toEqual(['1', '3', '6', '12']);
  });

  it('stores the chosen installments as a number', () => {
    render(<InstallmentsChosen />);
    expect(screen.getByLabelText('Cuotas')).toHaveValue('6');
    fireEvent.change(screen.getByLabelText('Cuotas'), { target: { value: '12' } });
    expect(screen.getByLabelText('Cuotas')).toHaveValue('12');
  });

  it('formats the number and shows the detected brand', () => {
    render(<BrandDetected />);
    expect(screen.getByLabelText('Número de tarjeta')).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByLabelText('VISA')).toBeInTheDocument();
  });

  it('rejects an unsupported brand on blur', async () => {
    render(<Empty />);
    typeAndBlur('Número de tarjeta', '378282246310005');
    expect(await screen.findByText('Solo aceptamos VISA y Mastercard')).toBeInTheDocument();
  });

  it('shows the unsupported brand story with its message', async () => {
    render(<UnsupportedBrand />);
    expect(await screen.findByText('Solo aceptamos VISA y Mastercard')).toBeInTheDocument();
  });

  it('rejects a number that fails Luhn', async () => {
    render(<Empty />);
    typeAndBlur('Número de tarjeta', '4242424242424241');
    expect(await screen.findByText('Revisa el número de la tarjeta.')).toBeInTheDocument();
  });

  it('rejects an expired card', async () => {
    render(<Empty />);
    typeAndBlur('Vence', '0324');
    expect(await screen.findByText('La tarjeta está vencida.')).toBeInTheDocument();
  });

  it('rejects a short CVC and a short holder name', async () => {
    render(<Empty />);
    typeAndBlur('CVC', '12');
    typeAndBlur('Nombre en la tarjeta', 'A');
    expect(await screen.findByText('El CVC tiene 3 o 4 dígitos.')).toBeInTheDocument();
    expect(await screen.findByText('Campo obligatorio')).toBeInTheDocument();
  });

  it('shows one alert per field with errors', async () => {
    render(<WithErrors />);
    expect(await screen.findByText('La tarjeta está vencida.')).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(4);
  });

  it('disables every field', () => {
    render(<Disabled />);
    for (const label of ['Número de tarjeta', 'Nombre en la tarjeta', 'Vence', 'CVC', 'Cuotas']) {
      expect(screen.getByLabelText(label)).toBeDisabled();
    }
  });

  it('keeps long values in the form', async () => {
    render(<LongContent />);
    expect(await screen.findByText('La tarjeta está vencida.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre en la tarjeta')).toHaveValue(
      'María de los Ángeles Fernández-Rodríguez de la Santísima Trinidad',
    );
  });
});
