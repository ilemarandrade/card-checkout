import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { ExpiryCvcRow } from './ExpiryCvcRow';
import type { ExpiryCvcRowProps } from './ExpiryCvcRow';

function Stateful(props: ExpiryCvcRowProps) {
  const [expiry, setExpiry] = useState(props.expiry);
  const [cvc, setCvc] = useState(props.cvc);
  return (
    <ExpiryCvcRow
      {...props}
      expiry={expiry}
      cvc={cvc}
      onExpiryChange={(value) => {
        setExpiry(value);
        props.onExpiryChange(value);
      }}
      onCvcChange={(value) => {
        setCvc(value);
        props.onCvcChange(value);
      }}
    />
  );
}

const meta = {
  title: 'Molecules/ExpiryCvcRow',
  component: ExpiryCvcRow,
  render: (args) => <Stateful {...args} />,
  args: {
    expiry: '',
    cvc: '',
    onExpiryChange: () => undefined,
    onCvcChange: () => undefined,
  },
} satisfies Meta<typeof ExpiryCvcRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Filled: Story = { args: { expiry: '12/30', cvc: '123' } };

export const WithErrors: Story = {
  args: {
    expiry: '03/24',
    cvc: '12',
    errors: { expiry: 'La tarjeta está vencida.', cvc: 'El CVC tiene 3 o 4 dígitos.' },
  },
};

export const Disabled: Story = { args: { expiry: '12/30', cvc: '123', disabled: true } };

export const LongContent: Story = {
  args: {
    expiry: '03/24',
    cvc: '12',
    errors: {
      expiry: 'Este mensaje de vencimiento es largo a propósito para revisar el salto de línea.',
      cvc: 'Este mensaje del CVC también es largo a propósito para revisar el salto de línea.',
    },
  },
};
