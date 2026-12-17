import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './DeliveryForm.stories';

const { Empty, Filled, WithErrors, Disabled, LongContent } = composeStories(stories);

const labels = [
  'Nombre completo',
  'Correo electrónico',
  'Celular',
  'Dirección',
  'Ciudad',
  'Departamento',
];

const typeAndBlur = (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

describe('DeliveryForm', () => {
  it('renders every delivery field', () => {
    render(<Empty />);
    for (const label of labels) expect(screen.getByLabelText(label)).toBeInTheDocument();
    expect(screen.getByText('Te enviaremos el comprobante.')).toBeInTheDocument();
  });

  it('shows the stored values', () => {
    render(<Filled />);
    expect(screen.getByLabelText('Ciudad')).toHaveValue('Medellín');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('rejects a mobile that does not start with 3', async () => {
    render(<Empty />);
    typeAndBlur('Celular', '2001234567');
    expect(await screen.findByText('Celular inválido')).toBeInTheDocument();
  });

  it('rejects an invalid email', async () => {
    render(<Empty />);
    typeAndBlur('Correo electrónico', 'ana@');
    expect(await screen.findByText('Email inválido')).toBeInTheDocument();
  });

  it('requires the text fields', async () => {
    render(<Empty />);
    typeAndBlur('Dirección', '');
    expect(await screen.findByText('Campo obligatorio')).toBeInTheDocument();
  });

  it('shows one alert per invalid field', async () => {
    render(<WithErrors />);
    expect(await screen.findByText('Celular inválido')).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(4);
  });

  it('disables every field', () => {
    render(<Disabled />);
    for (const label of labels) expect(screen.getByLabelText(label)).toBeDisabled();
  });

  it('keeps long values', () => {
    render(<LongContent />);
    expect(screen.getByLabelText('Departamento')).toHaveValue(
      'Archipiélago de San Andrés, Providencia y Santa Catalina',
    );
  });
});
