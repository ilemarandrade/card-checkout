import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { Input } from './Input';
import * as stories from './Input.stories';

const { Default, Email, Phone, Numeric, Invalid, Disabled, WithBrand, LongContent } =
  composeStories(stories);

describe('Input', () => {
  it('is not invalid by default', () => {
    render(<Default />);
    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
  });

  it('invalid sets aria-invalid="true"', () => {
    render(<Invalid />);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('disabled does not take focus', () => {
    render(<Disabled />);
    const input = screen.getByRole('textbox');
    input.focus();
    expect(input).toBeDisabled();
    expect(input).not.toHaveFocus();
    expect(input).toHaveValue('Laura Gómez');
  });

  it('supports email, tel and numeric variants', () => {
    render(
      <>
        <Email />
        <Phone />
        <Numeric />
      </>,
    );
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Celular')).toHaveAttribute('type', 'tel');
    expect(screen.getByLabelText('Número de tarjeta')).toHaveAttribute('inputmode', 'numeric');
  });

  it('withBrand leaves room on the right and shows the logo', () => {
    render(<WithBrand />);
    expect(screen.getByRole('textbox')).toHaveClass('pr-18');
    expect(screen.getByRole('img', { name: 'VISA' })).toBeInTheDocument();
  });

  it('forwards the ref and keeps 16 px text with 48 px height', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} aria-label="x" />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
    expect(ref.current).toHaveClass('min-h-12', 'text-md');
  });

  it('keeps long values inside the field', () => {
    render(<LongContent />);
    expect(screen.getByRole('textbox')).toHaveClass('w-full');
  });

  it('invalid keeps the danger border and halo on focus', () => {
    render(<Invalid />);
    const field = screen.getByRole('textbox');
    expect(field).toHaveClass('focus:border-danger-500', 'focus:ring-danger-500');
    expect(field).not.toHaveClass('focus:border-primary-500', 'focus:ring-primary-100');
  });

  it('valid focus uses the primary border and halo', () => {
    render(<Default />);
    expect(screen.getByRole('textbox')).toHaveClass(
      'focus:border-primary-500',
      'focus:ring-primary-100',
    );
  });
});
