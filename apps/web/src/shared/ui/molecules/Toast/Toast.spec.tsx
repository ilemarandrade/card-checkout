import { composeStories } from '@storybook/react';
import { act, render, screen } from '@testing-library/react';

import * as stories from './Toast.stories';

const { Default, LongContent } = composeStories(stories);

describe('Toast', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('announces the message as a status above the other layers', () => {
    render(<Default />);
    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent('Compra confirmada. El stock ya se actualizó.');
    expect(toast).toHaveClass('fixed', 'z-60', 'inset-x-4');
  });

  it('calls onDismiss after 5 s by default, not before', () => {
    const onDismiss = jest.fn();
    render(<Default onDismiss={onDismiss} />);
    act(() => jest.advanceTimersByTime(4999));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('honours a custom duration', () => {
    const onDismiss = jest.fn();
    render(<Default onDismiss={onDismiss} durationMs={1000} />);
    act(() => jest.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('does not restart the timer when the parent re-renders with a new callback', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = render(<Default onDismiss={first} />);
    act(() => jest.advanceTimersByTime(3000));
    rerender(<Default onDismiss={second} />);
    act(() => jest.advanceTimersByTime(2000));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('clears the timer on unmount', () => {
    const onDismiss = jest.fn();
    const { unmount } = render(<Default onDismiss={onDismiss} />);
    unmount();
    act(() => jest.advanceTimersByTime(6000));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('lets a long message wrap', () => {
    render(<LongContent />);
    expect(screen.getByRole('status').textContent).toMatch(/^Compra confirmada/);
  });
});
