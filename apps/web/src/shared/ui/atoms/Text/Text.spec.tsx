import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Text.stories';

const { Default, Heading, Muted, Danger, Medium, LongContent } = composeStories(stories);

describe('Text', () => {
  it('renders a paragraph by default', () => {
    const { container } = render(<Default />);
    expect(container.querySelector('p')).toHaveTextContent('Pagar con tarjeta de crédito');
  });

  it('as="h1" renders a level 1 heading', () => {
    render(<Heading />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('applies size, weight and tone classes', () => {
    render(
      <>
        <Muted data-testid="muted" />
        <Danger data-testid="danger" />
        <Medium data-testid="medium" />
      </>,
    );
    expect(screen.getByTestId('muted')).toHaveClass('text-sm', 'text-neutral-500');
    expect(screen.getByTestId('danger')).toHaveClass('text-xs', 'text-danger-500');
    expect(screen.getByTestId('medium')).toHaveClass('font-medium');
  });

  it('keeps long content', () => {
    render(<LongContent />);
    expect(screen.getByText(/Supercalifragilistico/)).toBeInTheDocument();
  });
});
