import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import * as stories from './Badge.stories';

const { Default, Success, Danger, Warning, LongContent } = composeStories(stories);

describe('Badge', () => {
  it('applies a distinct theme class per tone', () => {
    const classes = [Default, Success, Danger, Warning].map((Story) => {
      const { container, unmount } = render(<Story />);
      const value = (container.firstElementChild as HTMLElement).className;
      unmount();
      return value;
    });
    expect(new Set(classes).size).toBe(4);
    expect(classes[1]).toContain('text-primary-700');
    expect(classes[2]).toContain('text-danger-500');
    expect(classes[3]).toContain('text-warning-500');
  });

  it('shows its text', () => {
    render(<LongContent />);
    expect(screen.getByText('Disponible para entrega inmediata')).toBeInTheDocument();
  });
});
