import type { Meta, StoryObj } from '@storybook/react';

import type { ProductDto } from '@/catalog';

import { ProductCard } from './ProductCard';

const product: ProductDto = {
  id: 'prod-1',
  name: 'Audífonos inalámbricos',
  description: 'Cancelación de ruido y hasta 30 horas de batería.',
  priceInCents: 24990000,
  currency: 'COP',
  stock: 10,
  imageUrl: '/images/products/audifonos.webp',
};

const meta = {
  title: 'Organisms/ProductCard',
  component: ProductCard,
  args: { product, onPay: () => undefined },
} satisfies Meta<typeof ProductCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LowStock: Story = { args: { product: { ...product, stock: 2 } } };

export const SoldOut: Story = { args: { product: { ...product, stock: 0 } } };

export const LongContent: Story = {
  args: {
    product: {
      ...product,
      name: 'Audífonos inalámbricos con cancelación activa de ruido y estuche de carga rápida',
      description:
        'Descripciónmuylargasinespaciosparacomprobarquenodesbordaa320pxdeanchoyademásunaparteconespaciosnormales para ver el corte de línea habitual en la tarjeta.',
    },
  },
};
