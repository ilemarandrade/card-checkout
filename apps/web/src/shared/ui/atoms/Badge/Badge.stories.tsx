import type { Meta, StoryObj } from '@storybook/react';

import { Badge } from './Badge';

const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  args: { tone: 'neutral', children: 'Agotado' },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Success: Story = { args: { tone: 'success', children: 'Disponible' } };

export const Low: Story = { args: { tone: 'low', children: 'Últimas 3 unidades' } };

export const Danger: Story = { args: { tone: 'danger', children: 'Pago rechazado' } };

export const Warning: Story = { args: { tone: 'warning', children: 'En verificación' } };

export const LongContent: Story = {
  args: { tone: 'success', children: 'Disponible para entrega inmediata' },
};
