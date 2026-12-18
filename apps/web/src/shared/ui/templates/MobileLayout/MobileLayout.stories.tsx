import type { Meta, StoryObj } from '@storybook/react';

import { Text } from '@/shared/ui/atoms/Text';

import { MobileLayout } from './MobileLayout';

const meta = {
  title: 'Templates/MobileLayout',
  component: MobileLayout,
  args: {
    title: 'Productos',
    subtitle: 'Paga con tu tarjeta en un solo paso.',
    children: <Text>Contenido de la pantalla.</Text>,
  },
} satisfies Meta<typeof MobileLayout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongTitle: Story = {
  args: {
    title: 'Un título extremadamente largo para comprobar que el encabezado no desborda a 320 px',
  },
};

export const CustomBrandLabel: Story = { args: { title: undefined, brandLabel: 'Resultado' } };

export const Centered: Story = { args: { title: undefined, centered: true } };
