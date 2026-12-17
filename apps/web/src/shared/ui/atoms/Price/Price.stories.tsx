import type { Meta, StoryObj } from '@storybook/react';

import { Price } from './Price';

const meta = {
  title: 'Atoms/Price',
  component: Price,
  args: { cents: 11300000 },
} satisfies Meta<typeof Price>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Medium: Story = { args: { size: 'md' } };

export const ExtraLarge: Story = { args: { size: 'xl' } };

export const LongContent: Story = { args: { cents: 99999999900, size: 'xl' } };
