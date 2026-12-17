import type { Meta, StoryObj } from '@storybook/react';

import { CardBrandLogo } from './CardBrandLogo';

const meta = {
  title: 'Atoms/CardBrandLogo',
  component: CardBrandLogo,
  args: { brand: 'VISA' },
} satisfies Meta<typeof CardBrandLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Visa: Story = {};

export const Mastercard: Story = { args: { brand: 'MASTERCARD' } };

/** Renders nothing: the field simply shows no logo. */
export const Unknown: Story = { args: { brand: 'UNKNOWN' } };
