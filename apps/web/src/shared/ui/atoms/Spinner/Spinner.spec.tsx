import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Spinner.stories';

const { Default, LongContent } = composeStories(stories);

describe('Spinner', () => {
  it('exposes its label as the accessible name of the status', () => {
    render(<Default label="Cargando productos" />);
    expect(screen.getByRole('status', { name: 'Cargando productos' })).toBeInTheDocument();
  });

  it('renders long labels', () => {
    render(<LongContent />);
    expect(screen.getByRole('status', { name: /catálogo completo/ })).toBeInTheDocument();
  });
});
