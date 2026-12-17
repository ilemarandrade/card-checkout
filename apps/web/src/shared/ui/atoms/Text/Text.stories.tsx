import type { Meta, StoryObj } from '@storybook/react';

import { Text } from './Text';

const meta = {
  title: 'Atoms/Text',
  component: Text,
  args: { children: 'Pagar con tarjeta de crédito' },
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Heading: Story = { args: { as: 'h1', size: '2xl', weight: 'bold' } };

export const Muted: Story = { args: { tone: 'muted', size: 'sm' } };

export const Danger: Story = { args: { tone: 'danger', size: 'xs' } };

export const Medium: Story = { args: { weight: 'medium', size: 'sm' } };

export const LongContent: Story = {
  args: {
    children:
      'Supercalifragilisticoespialidosoparaunaproductoconunnombremuylargoquenocabeenlalinea y más texto que debe partirse sin generar scroll horizontal.',
  },
};
