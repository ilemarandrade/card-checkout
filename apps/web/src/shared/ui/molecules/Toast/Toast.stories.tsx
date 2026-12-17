import type { Meta, StoryObj } from '@storybook/react';

import { Toast } from './Toast';

const meta = {
  title: 'Molecules/Toast',
  component: Toast,
  args: { message: 'Compra confirmada. El stock ya se actualizó.', onDismiss: () => undefined },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-40 bg-neutral-50">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongContent: Story = {
  args: {
    message:
      'Compra confirmada. El stock de Audífonos inalámbricos Aura con cancelación de ruido activa ya se actualizó.',
  },
};
