import type { Meta, StoryObj } from '@storybook/react';

import { StockIndicator } from './StockIndicator';

const meta = {
  title: 'Molecules/StockIndicator',
  component: StockIndicator,
  args: { stock: 10 },
} satisfies Meta<typeof StockIndicator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plenty: Story = { args: { stock: 10 } };

export const Low: Story = { args: { stock: 2 } };

export const Last: Story = { args: { stock: 1 } };

export const SoldOut: Story = { args: { stock: 0 } };
