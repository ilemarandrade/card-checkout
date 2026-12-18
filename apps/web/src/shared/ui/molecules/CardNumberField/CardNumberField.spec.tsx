import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { CardNumberField } from './CardNumberField';
import * as stories from './CardNumberField.stories';

const { Empty, Visa, Mastercard, UnsupportedBrand, Disabled } = composeStories(stories);

const field = () => screen.getByLabelText('Número de tarjeta');

describe('CardNumberField', () => {
  it('hands the ref to the input', () => {
    const ref = createRef<HTMLInputElement>();
    render(<CardNumberField ref={ref} value="" onChange={() => undefined} />);
    expect(ref.current).toBe(field());
  });

  it('emits digits and shows the Mastercard logo while typing', () => {
    const onChange = jest.fn();
    render(<Empty onChange={onChange} />);
    fireEvent.change(field(), { target: { value: '5555 5555' } });
    expect(onChange).toHaveBeenCalledWith('55555555');
    expect(field()).toHaveValue('5555 5555');
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
  });

  it('normalizes a pasted number', () => {
    const onChange = jest.fn();
    render(<Empty onChange={onChange} />);
    fireEvent.change(field(), { target: { value: '4242-4242-4242-4242' } });
    expect(onChange).toHaveBeenCalledWith('4242424242424242');
  });

  it('caps the digits at 19', () => {
    const onChange = jest.fn();
    render(<Empty onChange={onChange} />);
    fireEvent.change(field(), { target: { value: '12345678901234567890123' } });
    expect(onChange).toHaveBeenCalledWith('1234567890123456789');
  });

  it('formats the value and shows VISA', () => {
    render(<Visa />);
    expect(field()).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument();
  });

  it('shows Mastercard for a Mastercard number', () => {
    render(<Mastercard />);
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
  });

  it('has numeric keyboard and cc-number autocomplete', () => {
    render(<Empty />);
    expect(field()).toHaveAttribute('inputmode', 'numeric');
    expect(field()).toHaveAttribute('autocomplete', 'cc-number');
  });

  it('shows the hint and no logo when empty', () => {
    render(<Empty />);
    expect(screen.getByText('Aceptamos VISA y Mastercard.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows the error as an alert', () => {
    render(<UnsupportedBrand />);
    expect(screen.getByRole('alert')).toHaveTextContent('Solo aceptamos VISA y Mastercard');
    expect(field()).toHaveAttribute('aria-invalid', 'true');
  });

  it('can be disabled', () => {
    render(<Disabled />);
    expect(field()).toBeDisabled();
  });
});
