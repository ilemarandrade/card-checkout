import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import { retina } from './ProductCard';
import * as stories from './ProductCard.stories';

const { Default, LowStock, SoldOut, LongContent } = composeStories(stories);

describe('retina', () => {
  it('adds @2x before the extension', () => {
    expect(retina('/images/products/x.webp')).toBe('/images/products/x@2x.webp');
  });

  it('keeps dots in the path intact', () => {
    expect(retina('/v1.2/x.png')).toBe('/v1.2/x@2x.png');
  });
});

describe('ProductCard', () => {
  it('renders a lazy, sized, async-decoded image with a 2x srcset and the product name as alt', () => {
    render(<Default />);
    const img = screen.getByRole('img', { name: 'Audífonos inalámbricos' });
    expect(img).toHaveAttribute('width', '400');
    expect(img).toHaveAttribute('height', '400');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
    expect(img.getAttribute('srcset')).toContain('@2x.webp 2x');
    expect(img).not.toHaveAttribute('fetchpriority');
  });

  it('loads the image eagerly with high priority when priority is set', () => {
    render(<Default priority />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('fetchpriority', 'high');
  });

  it('shows name, description, price and stock', () => {
    render(<LowStock />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Audífonos inalámbricos');
    expect(screen.getByText(/Cancelación de ruido/)).toBeInTheDocument();
    expect(screen.getByText(/249\.900/)).toBeInTheDocument();
    expect(screen.getByText('Últimas 2 unidades')).toBeInTheDocument();
  });

  it('calls onPay with the chosen quantity', () => {
    const onPay = jest.fn();
    render(<Default onPay={onPay} />);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar cantidad' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' }));
    expect(onPay).toHaveBeenCalledWith(2);
  });

  it('disables paying and the selector when sold out', () => {
    render(<SoldOut />);
    expect(screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Aumentar cantidad' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Disminuir cantidad' })).toBeDisabled();
    expect(screen.getByText('Agotado')).toBeInTheDocument();
  });

  it('lets long text break instead of overflowing', () => {
    render(<LongContent />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('break-words');
    expect(screen.getByText(/Descripciónmuylarga/)).toHaveClass('break-words');
  });
});
