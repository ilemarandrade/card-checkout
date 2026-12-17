import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './CheckoutLayout.stories';

const { Default, LongContent } = composeStories(stories);

describe('CheckoutLayout', () => {
  it('shows the step, the title, the content and the action', () => {
    render(<Default />);
    expect(screen.getByText('Paso 2 de 2')).toBeInTheDocument();
    expect(screen.getByText(/Resumen$/, { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Resumen de tu compra' })).toBeVisible();
    expect(screen.getByText('Contenido del paso.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('renders a step without a detail part', () => {
    render(<Default step="Paso 1 de 2" />);
    expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument();
  });

  it('links the title through titleId', () => {
    render(<Default titleId="t1" />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('id', 't1');
  });

  it('keeps long content in a scrollable region', () => {
    render(<LongContent />);
    expect(
      screen.getByText('Línea de contenido 1 con texto suficiente para forzar el scroll interno.')
        .parentElement,
    ).toHaveClass('overflow-y-auto');
  });
});
