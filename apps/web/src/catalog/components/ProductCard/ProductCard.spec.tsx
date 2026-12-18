import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import { retina } from './ProductCard';
import * as stories from './ProductCard.stories';

const { Default, LowStock, SoldOut, LongContent } = composeStories(stories);

describe('retina', () => {
  it('leaves URLs without an extension alone', () => {
    expect(retina('data:image/svg+xml;charset=utf-8,%3Csvg%3E')).toBe(
      'data:image/svg+xml;charset=utf-8,%3Csvg%3E',
    );
    expect(retina('https://picsum.photos/id/1/400/400')).toBe('https://picsum.photos/id/1/400/400');
  });

  it('adds @2x before the extension', () => {
    expect(retina('/images/products/x.webp')).toBe('/images/products/x@2x.webp');
  });

  it('keeps dots in the path intact', () => {
    expect(retina('/v1.2/x.png')).toBe('/v1.2/x@2x.png');
  });
});

describe('ProductCard', () => {
  it('renders a lazy, sized, async-decoded image with a 2x srcset and the product name as alt', () => {
    const product = { ...Default.args.product!, imageUrl: '/images/products/audifonos.webp' };
    render(<Default product={product} />);
    const img = screen.getByRole('img', { name: 'Audífonos inalámbricos Aura' });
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
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Termo de acero 750 ml');
    expect(screen.getByText(/Mantiene tus bebidas/)).toBeInTheDocument();
    expect(screen.getByText(/64\.900/)).toBeInTheDocument();
    expect(screen.getByText('Últimas 3 unidades')).toBeInTheDocument();
  });

  it('calls onPay with the chosen quantity', () => {
    const onPay = jest.fn();
    render(<Default onPay={onPay} />);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar cantidad' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' }));
    expect(onPay).toHaveBeenCalledWith(2);
  });

  it('disables paying and the selector and greys the image when sold out', () => {
    render(<SoldOut />);
    expect(screen.getByRole('button', { name: 'Pagar con tarjeta de crédito' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Aumentar cantidad' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Disminuir cantidad' })).toBeDisabled();
    expect(screen.getByRole('img')).toHaveClass('grayscale');
    expect(screen.getByText('Agotado')).toBeInTheDocument();
  });

  it('lets long text break instead of overflowing', () => {
    render(<LongContent />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveClass('line-clamp-2', 'wrap-anywhere');
    expect(screen.getByText(/Seis bolsas/)).toHaveClass('line-clamp-3', 'wrap-anywhere');
  });
});
