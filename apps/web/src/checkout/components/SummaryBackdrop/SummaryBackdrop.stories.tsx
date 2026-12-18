import type { Meta, StoryObj } from '@storybook/react';

import { SummaryBackdrop } from './SummaryBackdrop';

const placeholder =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#e5e5e5"/><circle cx="200" cy="150" r="60" fill="#c4c4c4"/></svg>',
  );

const noop = () => undefined;

const meta = {
  title: 'Checkout/SummaryBackdrop',
  component: SummaryBackdrop,
  parameters: { layout: 'fullscreen' },
  args: {
    product: { name: 'Audífonos inalámbricos Aura', imageUrl: placeholder, priceCents: 18990000 },
    quantity: 1,
    summary: { baseFeeCents: 100000, deliveryFeeCents: 900000, totalCents: 19990000 },
    card: { brand: 'VISA', last4: '4242', installments: 1 },
    delivery: { address: 'Calle 72 # 10-34, apto 501', city: 'Bogotá', department: 'Cundinamarca' },
    paying: false,
    onPay: noop,
    onEdit: noop,
    onClose: noop,
  },
} satisfies Meta<typeof SummaryBackdrop>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithCustomer: Story = {
  args: {
    customer: { fullName: 'Ana María Pérez', phone: '3001234567', email: 'ana@example.com' },
  },
};

export const Paying: Story = { args: { paying: true } };

export const WithError: Story = {
  args: { error: 'No pudimos procesar el pago. Intenta de nuevo.' },
};

export const ThreeInstallments: Story = {
  args: { card: { brand: 'MASTERCARD', last4: '5100', installments: 3 } },
};

export const LongContent: Story = {
  args: {
    product: {
      name: 'Audífonos inalámbricos Aura con cancelación de ruido activa y estuche de carga rápida',
      imageUrl: placeholder,
      priceCents: 18990000,
    },
    quantity: 12,
    summary: { baseFeeCents: 100000, deliveryFeeCents: 900000, totalCents: 228780000 },
    customer: {
      fullName: 'Ana María Pérez Rodríguez de la Hoz',
      phone: '3001234567',
      email: 'ana.maria.perez.rodriguez.de.la.hoz@correo-de-ejemplo-muy-largo.com.co',
    },
    delivery: {
      address:
        'Carrera 100 # 200-300, torre 5, apartamento 1204, conjunto residencial Los Almendros',
      city: 'San Andrés de Tumaco',
      department: 'Archipiélago de San Andrés, Providencia y Santa Catalina',
    },
  },
};
