import { composeStories } from '@storybook/react';
import { render, screen } from '@testing-library/react';

import { formatCOP } from '@/shared/lib/format-cop';

import * as stories from './SummaryRow.stories';

const { Default, Total, LongContent } = composeStories(stories);

// formatCOP uses a non-breaking space, which getByText's default normalizer would collapse.
const amount = (cents: number) =>
  screen.getByText((_, el) => el?.tagName === 'DD' && el.textContent === formatCOP(cents));

describe('SummaryRow', () => {
  it('formats the amount with formatCOP', () => {
    render(<Default cents={300000} />);
    expect(amount(300000)).toBeInTheDocument();
  });

  it('exposes label and amount as a term and its description', () => {
    render(<Default />);
    expect(screen.getByText('Tarifa base').tagName).toBe('DT');
    expect(amount(100000).tagName).toBe('DD');
  });

  it('emphasis adds the top border and bold amount', () => {
    render(<Total />);
    expect(screen.getByText('Total').parentElement).toHaveClass('border-t');
    expect(amount(19990000)).toHaveClass('font-bold');
  });

  it('never wraps the amount while the label may wrap', () => {
    render(<LongContent />);
    expect(amount(37980000)).toHaveClass('whitespace-nowrap');
    expect(screen.getByText(/Audífonos/)).toHaveClass('min-w-0');
  });
});
