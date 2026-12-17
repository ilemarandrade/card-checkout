import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '@/shared/ui/atoms/Button';

import { CheckoutLayout } from './CheckoutLayout';

const meta = {
  title: 'Templates/CheckoutLayout',
  component: CheckoutLayout,
  args: {
    step: 'Paso 2 de 2 · Resumen',
    title: 'Resumen de tu compra',
    children: <p className="m-0 text-sm text-neutral-700">Contenido del paso.</p>,
    action: (
      <Button variant="primary" fullWidth>
        Continuar
      </Button>
    ),
  },
  decorators: [
    (Story) => (
      <div className="h-96 max-w-sm border border-neutral-300">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CheckoutLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongContent: Story = {
  args: {
    title: 'Resumen de tu compra con un título bastante largo que debe partirse en líneas',
    children: (
      <>
        {Array.from({ length: 12 }, (_, i) => (
          <p key={i} className="m-0 text-sm text-neutral-700">
            Línea de contenido {i + 1} con texto suficiente para forzar el scroll interno.
          </p>
        ))}
      </>
    ),
  },
};
