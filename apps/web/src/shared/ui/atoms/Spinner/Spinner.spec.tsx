import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Spinner.stories';

const { Default, Large, LongContent } = composeStories(stories);

describe('Spinner', () => {
  it('exposes its label as the accessible name of the status', () => {
    render(<Default label="Cargando productos" />);
    expect(screen.getByRole('status', { name: 'Cargando productos' })).toBeInTheDocument();
  });

  it('renders long labels', () => {
    render(<LongContent />);
    expect(screen.getByRole('status', { name: /catálogo completo/ })).toBeInTheDocument();
  });

  it('draws the large spinner at 40 px in the primary color', () => {
    render(<Large />);
    const ring = screen.getByRole('status').firstElementChild;
    expect(ring).toHaveClass('size-10', 'text-primary-500');
  });
});
