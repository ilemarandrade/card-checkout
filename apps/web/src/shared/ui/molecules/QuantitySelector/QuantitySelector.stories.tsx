import type { Meta, StoryObj } from '@storybook/react';

import { QuantitySelector } from './QuantitySelector';

const meta = {
  title: 'Molecules/QuantitySelector',
  component: QuantitySelector,
  args: { value: 2, max: 10, onChange: () => undefined },
} satisfies Meta<typeof QuantitySelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AtMax: Story = { args: { value: 5, max: 10 } };

export const AtMin: Story = { args: { value: 1 } };

export const Disabled: Story = { args: { disabled: true } };
