import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Label.stories';

const { Default, Required, LongContent } = composeStories(stories);

describe('Label', () => {
  it('points at its field', () => {
    render(
      <>
        <Default />
        <input id="field" />
      </>,
    );
    expect(screen.getByLabelText('Número de tarjeta')).toHaveAttribute('id', 'field');
  });

  it('required adds a decorative mark without changing the accessible name', () => {
    render(
      <>
        <Required />
        <input id="field" />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Correo electrónico' })).toBeInTheDocument();
    const mark = screen.getByText('*');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark).toHaveClass('text-danger-500');
  });

  it('has no mark when not required', () => {
    render(<Default />);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });

  it('never truncates long text', () => {
    render(<LongContent />);
    expect(screen.getByText(/Dirección de entrega/)).not.toHaveClass('truncate');
  });
});
