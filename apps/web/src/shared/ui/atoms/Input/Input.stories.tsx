import type { Meta, StoryObj } from '@storybook/react';

import { CardBrandLogo } from '@/shared/ui/atoms/CardBrandLogo';

import { Input } from './Input';

const meta = {
  title: 'Atoms/Input',
  component: Input,
  args: { 'aria-label': 'Nombre y apellidos', placeholder: 'Nombre y apellidos' },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithValue: Story = { args: { defaultValue: 'Laura Gómez' } };

export const Email: Story = {
  args: { type: 'email', 'aria-label': 'Correo electrónico', placeholder: 'nombre@correo.com' },
};

export const Phone: Story = {
  args: { type: 'tel', 'aria-label': 'Celular', placeholder: '3001234567' },
};

export const Numeric: Story = {
  args: {
    inputMode: 'numeric',
    'aria-label': 'Número de tarjeta',
    placeholder: '0000 0000 0000 0000',
  },
};

export const Invalid: Story = { args: { invalid: true, defaultValue: '03/24' } };

export const Disabled: Story = { args: { disabled: true, defaultValue: 'Laura Gómez' } };

export const WithBrand: Story = {
  args: { withBrand: true, inputMode: 'numeric', defaultValue: '4242 4242 4242 4242' },
  render: (args) => (
    <div className="relative flex items-center">
      <Input {...args} />
      <span className="absolute right-3">
        <CardBrandLogo brand="VISA" />
      </span>
    </div>
  ),
};

export const LongContent: Story = {
  args: {
    defaultValue: 'Laura Alejandra Gómez de la Hoz Fernández de Castro y Montenegro Villalobos',
  },
};
