import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Price.stories';

const { Default, Medium, ExtraLarge, LongContent } = composeStories(stories);

describe('Price', () => {
  it('shows 11300000 cents as 113.000', () => {
    render(<Default />);
    expect(screen.getByText(/113\.000/)).toBeInTheDocument();
  });

  it('applies the size class', () => {
    render(
      <>
        <Medium />
        <ExtraLarge />
      </>,
    );
    const [md, xl] = screen.getAllByText(/113\.000/);
    expect(md).toHaveClass('text-md');
    expect(xl).toHaveClass('text-2xl');
  });

  it('shows large amounts without splitting', () => {
    render(<LongContent />);
    expect(screen.getByText(/999\.999\.999/)).toHaveClass('whitespace-nowrap');
  });
});
