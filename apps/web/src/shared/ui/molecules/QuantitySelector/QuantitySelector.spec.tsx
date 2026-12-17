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

  it('groups the controls as "Cantidad"', () => {
    render(<Default />);
    expect(screen.getByRole('group', { name: 'Cantidad' })).toBeInTheDocument();
  });

  it('explains the limit when stock is what caps it', () => {
    render(<Default max={3} value={3} />);
    expect(screen.getByText('Máximo 3 unidades: es el stock disponible.')).toBeInTheDocument();
  });

  it('uses the singular for a single unit', () => {
    render(<Default max={1} value={1} />);
    expect(screen.getByText('Máximo 1 unidad: es el stock disponible.')).toBeInTheDocument();
  });

  it('shows no stock hint at the rule cap or below it', () => {
    const { rerender } = render(<AtMax />);
    expect(screen.queryByText(/es el stock disponible/)).not.toBeInTheDocument();
    rerender(<Default max={3} value={2} />);
    expect(screen.queryByText(/es el stock disponible/)).not.toBeInTheDocument();
  });
});
