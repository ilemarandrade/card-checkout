import type { Meta, StoryObj } from '@storybook/react';

import { SummaryRow } from './SummaryRow';

const meta = {
  title: 'Molecules/SummaryRow',
  component: SummaryRow,
  args: { label: 'Tarifa base', cents: 100000 },
  decorators: [
    (Story) => (
      <dl className="max-w-90 m-0">
        <Story />
      </dl>
    ),
  ],
} satisfies Meta<typeof SummaryRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Total: Story = { args: { label: 'Total', cents: 19990000, emphasis: true } };

export const LongContent: Story = {
  args: {
    label: 'Audífonos inalámbricos Aura con cancelación de ruido activa × 2',
    cents: 37980000,
  },
};
