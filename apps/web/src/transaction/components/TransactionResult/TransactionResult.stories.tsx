import type { Meta, StoryObj } from '@storybook/react';

import { TransactionResult } from './TransactionResult';

const noop = () => undefined;

const meta = {
  title: 'Transaction/TransactionResult',
  component: TransactionResult,
  parameters: { layout: 'fullscreen' },
  args: {
    status: 'APPROVED',
    pollingTimedOut: false,
    reference: 'CC-20261217-AB12CD',
    totalInCents: 19990000,
    createdAt: '2026-12-17T14:30:00.000Z',
    onBack: noop,
    onUseAnotherCard: noop,
  },
  decorators: [
    (Story) => (
      <div className="h-160 mx-auto max-w-sm border border-neutral-300">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TransactionResult>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Approved: Story = {};

export const Declined: Story = { args: { status: 'DECLINED' } };

export const Voided: Story = { args: { status: 'VOIDED' } };

export const Error: Story = { args: { status: 'ERROR' } };

export const Pending: Story = { args: { status: 'PENDING' } };

export const PendingTimedOut: Story = { args: { status: 'PENDING', pollingTimedOut: true } };

export const LongContent: Story = {
  args: {
    status: 'DECLINED',
    reference: 'CC-REFERENCIA-MUY-LARGA-0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ-0123456789',
    totalInCents: 228780000,
  },
};

export const WithoutDetails: Story = {
  args: { status: 'DECLINED', reference: null, totalInCents: null, createdAt: null },
};
