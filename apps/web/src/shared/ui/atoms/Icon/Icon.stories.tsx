import type { Meta, StoryObj } from '@storybook/react';

import { Icon } from './Icon';
import type { IconName } from './Icon';

const names: IconName[] = ['close', 'check', 'error', 'clock', 'truck', 'lock', 'alert'];

const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  args: { name: 'check' },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Large: Story = { args: { size: 'lg' } };

export const All: Story = {
  render: () => (
    <div className="flex flex-wrap gap-4 text-neutral-900">
      {names.map((name) => (
        <span key={name} className="flex items-center gap-2">
          <Icon name={name} />
          <Icon name={name} size="lg" />
        </span>
      ))}
    </div>
  ),
};

export const InheritsColor: Story = {
  args: { name: 'alert', size: 'lg' },
  decorators: [
    (Story) => (
      <span className="text-danger-500">
        <Story />
      </span>
    ),
  ],
};
