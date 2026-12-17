import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import { Select } from '@/shared/ui/atoms/Select';

import { FormField } from './FormField';
import * as stories from './FormField.stories';

const { WithHint, WithError, Disabled, Required, LongContent } = composeStories(stories);

describe('FormField', () => {
  it('links the label to the control through a generated id', () => {
    render(<WithHint />);
    const input = screen.getByLabelText('Correo electrónico');
    expect(input.id).toBeTruthy();
  });

  it('describes the control with the hint', () => {
    render(<WithHint />);
    const input = screen.getByLabelText('Correo electrónico');
    const hint = screen.getByText('Te enviaremos el comprobante.');
    expect(input).toHaveAttribute('aria-describedby', hint.id);
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('describes the control with the error, which is an alert', () => {
    render(<WithError />);
    const input = screen.getByLabelText('Vence');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('La tarjeta está vencida.');
    expect(input).toHaveAttribute('aria-describedby', alert.id);
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('replaces the hint with the error', () => {
    render(
      <FormField label="Vence" hint="Mes/Año" error="Error">
        <Select aria-label="x" />
      </FormField>,
    );
    expect(screen.queryByText('Mes/Año')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('has no description without hint or error', () => {
    render(<Disabled />);
    const input = screen.getByLabelText('Celular');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).toBeDisabled();
  });

  it('marks required with a decorative asterisk', () => {
    render(<Required />);
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  it('supports a render function for wrapped controls', () => {
    render(
      <FormField label="Número" hint="Ayuda">
        {({ id, 'aria-describedby': describedBy }) => (
          <div>
            <input id={id} aria-describedby={describedBy} />
          </div>
        )}
      </FormField>,
    );
    expect(screen.getByLabelText('Número')).toHaveAttribute('aria-describedby');
  });

  it('renders long content', () => {
    render(<LongContent />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
