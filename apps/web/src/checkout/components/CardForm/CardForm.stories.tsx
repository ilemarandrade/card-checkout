import type { Meta, StoryObj } from '@storybook/react';

import { FormHarness } from '@/checkout/testing/FormHarness';
import type { FormHarnessProps } from '@/checkout/testing/FormHarness';

import { CardForm } from './CardForm';

type StoryArgs = Pick<FormHarnessProps, 'values' | 'validateOnMount'> & { disabled?: boolean };

const meta = {
  title: 'Organisms/CardForm',
  component: CardForm,
  render: ({ values, validateOnMount, disabled }: StoryArgs) => (
    <FormHarness values={values} validateOnMount={validateOnMount}>
      <CardForm disabled={disabled} />
    </FormHarness>
  ),
  args: { disabled: false } as StoryArgs,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const BrandDetected: Story = {
  args: {
    values: { number: '4242424242424242', holder: 'Ana Pérez', expiry: '12/40', cvc: '123' },
  },
};

export const UnsupportedBrand: Story = {
  args: { values: { number: '378282246310005' }, validateOnMount: true },
};

export const WithErrors: Story = {
  args: {
    values: { number: '4242424242424241', holder: 'A', expiry: '03/24', cvc: '12' },
    validateOnMount: true,
  },
};

export const InstallmentsChosen: Story = {
  args: { values: { number: '5555555555554444', installments: 6 } },
};

export const Disabled: Story = {
  args: {
    values: { number: '4242424242424242', holder: 'Ana Pérez', expiry: '12/40', cvc: '123' },
    disabled: true,
  },
};

export const LongContent: Story = {
  args: {
    values: {
      number: '4242424242424242',
      holder: 'María de los Ángeles Fernández-Rodríguez de la Santísima Trinidad',
      expiry: '03/24',
      cvc: '12',
    },
    validateOnMount: true,
  },
};
