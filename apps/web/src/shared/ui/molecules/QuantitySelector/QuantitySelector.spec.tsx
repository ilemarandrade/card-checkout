import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './QuantitySelector.stories';

const { Default, AtMax, AtMin, Disabled } = composeStories(stories);

const increase = () => screen.getByRole('button', { name: 'Aumentar cantidad' });
const decrease = () => screen.getByRole('button', { name: 'Disminuir cantidad' });

describe('QuantitySelector', () => {
  it('disables increase at the stock limit', () => {
    render(<Default max={2} value={2} />);
    expect(increase()).toBeDisabled();
  });

  it('disables decrease at 1', () => {
    render(<AtMin />);
    expect(decrease()).toBeDisabled();
  });

  it('caps at 5 even with more stock', () => {
    render(<AtMax />);
    expect(increase()).toBeDisabled();
  });

  it('calls onChange with the next value when increasing', () => {
    const onChange = jest.fn();
    render(<Default value={1} max={3} onChange={onChange} />);
    fireEvent.click(increase());
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('calls onChange with the previous value when decreasing', () => {
    const onChange = jest.fn();
    render(<Default value={3} onChange={onChange} />);
    fireEvent.click(decrease());
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('disables both buttons without stock', () => {
    render(<Default max={0} value={1} />);
    expect(increase()).toBeDisabled();
    expect(decrease()).toBeDisabled();
  });

  it('disables both buttons when disabled', () => {
    render(<Disabled />);
    expect(increase()).toBeDisabled();
    expect(decrease()).toBeDisabled();
  });

  it('announces the value politely', () => {
    render(<Default value={4} />);
    expect(screen.getByText('4')).toHaveAttribute('aria-live', 'polite');
  });
});
