import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './MobileLayout.stories';

const { Default, LongTitle, CustomBrandLabel, Centered } = composeStories(stories);

describe('MobileLayout', () => {
  it('renders the title as the only h1 and the children', () => {
    render(<Default />);
    expect(screen.getByRole('heading', { level: 1, name: 'Productos' })).toBeInTheDocument();
    expect(screen.getByText('Contenido de la pantalla.')).toBeInTheDocument();
  });

  it('shows the brand bar and the subtitle', () => {
    render(<Default />);
    expect(screen.getByText('Tienda')).toBeInTheDocument();
    expect(screen.getByText('Paga con tu tarjeta en un solo paso.')).toBeInTheDocument();
  });

  it('omits the subtitle when not given', () => {
    render(<Default subtitle={undefined} />);
    expect(screen.queryByText('Paga con tu tarjeta en un solo paso.')).not.toBeInTheDocument();
  });

  it('shows a custom brand label and no h1 when there is no title', () => {
    render(<CustomBrandLabel />);
    expect(screen.getByText('Resultado')).toBeInTheDocument();
    expect(screen.queryByText('Tienda')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('centres the content when asked', () => {
    render(<Centered />);
    expect(screen.getByText('Contenido de la pantalla.').parentElement).toHaveClass(
      'justify-center',
    );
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
