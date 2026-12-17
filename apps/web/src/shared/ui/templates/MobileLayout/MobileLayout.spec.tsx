import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './MobileLayout.stories';

const { Default, LongTitle } = composeStories(stories);

describe('MobileLayout', () => {
  it('renders the title as the only h1 and the children', () => {
    render(<Default />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tienda' })).toBeInTheDocument();
    expect(screen.getByText('Contenido de la pantalla.')).toBeInTheDocument();
  });

  it('does not render its own main', () => {
    render(<Default />);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });

  it('lets a long title break instead of overflowing', () => {
    render(<LongTitle />);
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveClass('break-words');
    expect(title.className).not.toMatch(/(^|\s)w-(\d|\[)/);
  });
});
