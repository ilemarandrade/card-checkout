import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './StockIndicator.stories';

const { Plenty, Low, Last, SoldOut } = composeStories(stories);

describe('StockIndicator', () => {
  it('shows "Agotado" without stock', () => {
    render(<SoldOut />);
    expect(screen.getByText('Agotado')).toBeInTheDocument();
  });

  it('shows "Última unidad" for 1', () => {
    render(<Last />);
    expect(screen.getByText('Última unidad')).toBeInTheDocument();
  });

  it('shows "Últimas N unidades" for 2 and 3', () => {
    const { rerender } = render(<Low />);
    expect(screen.getByText('Últimas 2 unidades')).toBeInTheDocument();
    rerender(<Low stock={3} />);
    expect(screen.getByText('Últimas 3 unidades')).toBeInTheDocument();
  });

  it('shows "N disponibles" above 3', () => {
    render(<Plenty />);
    expect(screen.getByText('10 disponibles')).toBeInTheDocument();
  });
});
