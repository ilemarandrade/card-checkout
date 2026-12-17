import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Button.stories';

const { Default, Secondary, Ghost, Medium, FullWidth, Disabled, Loading, LongContent } =
  composeStories(stories);

describe('Button', () => {
  it('renders type="button" by default', () => {
    render(<Default />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('keeps an explicit type', () => {
    render(<Default type="submit" />);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  it('loading is disabled, busy and shows a spinner status', () => {
    render(<Loading />);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('is not busy when idle', () => {
    render(<Default />);
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('respects disabled', () => {
    render(<Disabled />);
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('applies a distinct class per variant', () => {
    const classes = [Default, Secondary, Ghost].map((Story) => {
      const { unmount } = render(<Story />);
      const value = screen.getByRole('button').className;
      unmount();
      return value;
    });
    expect(new Set(classes).size).toBe(3);
  });

  it('supports size, full width and long content', () => {
    render(
      <>
        <Medium />
        <FullWidth />
        <LongContent />
      </>,
    );
    const [medium, full, long] = screen.getAllByRole('button');
    expect(medium).toHaveClass('min-h-11');
    expect(full).toHaveClass('w-full');
    expect(long).toHaveClass('w-full');
  });
});
