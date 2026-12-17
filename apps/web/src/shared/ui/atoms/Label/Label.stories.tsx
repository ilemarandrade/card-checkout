import type { Meta, StoryObj } from '@storybook/react';

import { Label } from './Label';

const meta = {
  title: 'Atoms/Label',
  component: Label,
  args: { htmlFor: 'field', children: 'Número de tarjeta' },
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Required: Story = {
  args: { required: true, children: 'Correo electrónico' },
};

export const LongContent: Story = {
  args: {
    required: true,
    children: 'Dirección de entrega con barrio, conjunto residencial, torre y apartamento',
  },
};
