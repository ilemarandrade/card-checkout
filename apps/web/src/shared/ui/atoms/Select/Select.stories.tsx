import type { Meta, StoryObj } from '@storybook/react';

import { Select } from './Select';

const meta = {
  title: 'Atoms/Select',
  component: Select,
  args: {
    'aria-label': 'Cuotas',
    children: (
      <>
        <option value="1">1 cuota</option>
        <option value="3">3 cuotas</option>
        <option value="6">6 cuotas</option>
        <option value="12">12 cuotas</option>
      </>
    ),
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Invalid: Story = { args: { invalid: true } };

export const Disabled: Story = { args: { disabled: true } };

export const LongContent: Story = {
  args: {
    'aria-label': 'Ciudad',
    children: (
      <>
        <option>San Juan Bautista de Cartagena de Indias, Bolívar, Colombia</option>
        <option>Santiago de Cali, Valle del Cauca, Colombia</option>
      </>
    ),
  },
};
