import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { CardNumberField } from './CardNumberField';
import type { CardNumberFieldProps } from './CardNumberField';

function Stateful(props: CardNumberFieldProps) {
  const [value, setValue] = useState(props.value);
  return (
    <CardNumberField
      {...props}
      value={value}
      onChange={(digits) => {
        setValue(digits);
        props.onChange(digits);
      }}
    />
  );
}

const meta = {
  title: 'Molecules/CardNumberField',
  component: CardNumberField,
  render: (args) => <Stateful {...args} />,
  args: { value: '', onChange: () => undefined },
} satisfies Meta<typeof CardNumberField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Visa: Story = { args: { value: '4242424242424242' } };

export const Mastercard: Story = { args: { value: '5555555555554444' } };

export const UnsupportedBrand: Story = {
  args: { value: '378282246310005', error: 'Solo aceptamos VISA y Mastercard' },
};

export const InvalidLuhn: Story = {
  args: { value: '4242424242424241', error: 'Revisa el número de la tarjeta.' },
};

export const Disabled: Story = { args: { value: '4242424242424242', disabled: true } };

export const LongContent: Story = {
  args: {
    value: '4242424242424242424',
    error: 'Este mensaje es largo a propósito para comprobar el salto de línea a 320 píxeles.',
  },
};
