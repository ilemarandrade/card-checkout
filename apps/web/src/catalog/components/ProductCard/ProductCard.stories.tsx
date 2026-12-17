import type { Meta, StoryObj } from '@storybook/react';

import type { ProductDto } from '@/catalog';

import { ProductCard } from './ProductCard';

/** Offline placeholder: a tinted square with the picture icon, like the design system views. */
function placeholder(background: string, stroke: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` +
    `<rect width="400" height="400" fill="${background}"/>` +
    `<g transform="translate(152 152) scale(4)" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const neutralImage = placeholder('#f2f2f4', '#6b6f76');
const tintImage = placeholder('#eefbee', '#00825a');
const accentImage = placeholder('#dfff61', '#2c2a29');

const product: ProductDto = {
  id: 'prod-1',
  name: 'Audífonos inalámbricos Aura',
  description: 'Cancelación de ruido activa y hasta 30 horas de batería.',
  priceInCents: 18990000,
  currency: 'COP',
  stock: 12,
  imageUrl: neutralImage,
};

const meta = {
  title: 'Organisms/ProductCard',
  component: ProductCard,
  args: { product, onPay: () => undefined },
} satisfies Meta<typeof ProductCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LowStock: Story = {
  args: {
    product: {
      ...product,
      name: 'Termo de acero 750 ml',
      description: 'Mantiene tus bebidas frías 24 horas y calientes 12 horas.',
      priceInCents: 6490000,
      stock: 3,
      imageUrl: tintImage,
    },
  },
};

export const SoldOut: Story = {
  args: {
    product: {
      ...product,
      name: 'Mochila urbana impermeable',
      description: 'Compartimento acolchado para portátil de 15 pulgadas.',
      priceInCents: 14200000,
      stock: 0,
      imageUrl: accentImage,
    },
  },
};

export const LongContent: Story = {
  args: {
    product: {
      ...product,
      name: 'Kit de organizadores de viaje plegables con compresión para equipaje de mano, set de seis piezas',
      description:
        'Seis bolsas de tela reciclada con cierre de compresión, asas reforzadas y etiquetas intercambiables para separar ropa, calzado, cables y artículos de aseo durante viajes largos. DescripciónmuylargasinespaciosparacomprobarquenodesbordaA320px.',
      priceInCents: 124990000,
      stock: 8,
      imageUrl: tintImage,
    },
  },
};
