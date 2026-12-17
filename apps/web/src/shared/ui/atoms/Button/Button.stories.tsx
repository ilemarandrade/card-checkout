import type { Meta, StoryObj } from '@storybook/react';

import { Button } from './Button';

const meta = {
  title: 'Atoms/Button',
  component: Button,
  args: { variant: 'primary', children: 'Comprar con tarjeta' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Secondary: Story = { args: { variant: 'secondary' } };

export const Ghost: Story = { args: { variant: 'ghost' } };

export const Medium: Story = { args: { size: 'md' } };

export const FullWidth: Story = { args: { fullWidth: true } };

export const Disabled: Story = { args: { disabled: true } };

export const Loading: Story = { args: { loading: true, children: 'Procesando pago…' } };

export const LongContent: Story = {
  args: { fullWidth: true, children: 'Continuar al resumen de tu compra' },
};
