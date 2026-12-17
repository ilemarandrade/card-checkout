import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { Select } from './Select';
import * as stories from './Select.stories';

const { Default, Invalid, Disabled, LongContent } = composeStories(stories);

describe('Select', () => {
  it('shows its options', () => {
    render(<Default />);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      '1 cuota',
      '3 cuotas',
      '6 cuotas',
      '12 cuotas',
    ]);
    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-invalid');
  });

  it('invalid sets aria-invalid="true" and keeps the options', () => {
    render(<Invalid />);
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('respects disabled', () => {
    render(<Disabled />);
    expect(screen.getByRole('combobox')).toBeDisabled();
  });

  it('shares the Input look and forwards the ref', () => {
    const ref = createRef<HTMLSelectElement>();
    render(
      <Select ref={ref} aria-label="x">
        <option>a</option>
      </Select>,
    );
    expect(ref.current).toHaveClass('min-h-12', 'w-full', 'text-md');
  });

  it('renders long option text', () => {
    render(<LongContent />);
    expect(screen.getByRole('combobox')).toHaveClass('w-full');
  });

  it('invalid keeps the danger border and halo on focus', () => {
    render(<Invalid />);
    const field = screen.getByRole('combobox');
    expect(field).toHaveClass('focus:border-danger-500', 'focus:ring-danger-500');
    expect(field).not.toHaveClass('focus:border-primary-500', 'focus:ring-primary-100');
  });

  it('valid focus uses the primary border and halo', () => {
    render(<Default />);
    expect(screen.getByRole('combobox')).toHaveClass(
      'focus:border-primary-500',
      'focus:ring-primary-100',
    );
  });
});
