import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Badge.stories';

const { Default, Success, Low, Danger, Warning, LongContent } = composeStories(stories);

describe('Badge', () => {
  it('applies a distinct theme class per tone', () => {
    const classes = [Default, Success, Danger, Warning, Low].map((Story) => {
      const { container, unmount } = render(<Story />);
      const value = (container.firstElementChild as HTMLElement).className;
      unmount();
      return value;
    });
    expect(new Set(classes).size).toBe(5);
    expect(classes[1]).toContain('text-primary-700');
    expect(classes[2]).toContain('text-danger-500');
    expect(classes[3]).toContain('text-warning-500');
    expect(classes[4]).toContain('bg-accent-500');
  });

  it('draws the status dot as decoration only', () => {
    const { container } = render(<Success />);
    expect(container.querySelector('span[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.getByText('Disponible')).toBeInTheDocument();
  });

  it('shows its text', () => {
    render(<LongContent />);
    expect(screen.getByText('Disponible para entrega inmediata')).toBeInTheDocument();
  });
});
