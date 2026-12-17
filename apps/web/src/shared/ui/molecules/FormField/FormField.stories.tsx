import type { Meta, StoryObj } from '@storybook/react';

import { Input } from '@/shared/ui/atoms/Input';

import { FormField } from './FormField';

const meta = {
  title: 'Molecules/FormField',
  component: FormField,
  args: {
    label: 'Correo electrónico',
    hint: 'Te enviaremos el comprobante.',
    children: <Input placeholder="nombre@correo.com" />,
  },
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithHint: Story = {};

export const WithError: Story = {
  args: {
    label: 'Vence',
    hint: undefined,
    error: 'La tarjeta está vencida.',
    children: <Input defaultValue="03/24" />,
  },
};

export const Disabled: Story = {
  args: {
    label: 'Celular',
    hint: undefined,
    children: <Input defaultValue="300 123 4567" disabled />,
  },
};

export const Required: Story = { args: { required: true } };

export const LongContent: Story = {
  args: {
    label: 'Dirección de entrega con una etiqueta bastante larga para revisar el salto de línea',
    hint: undefined,
    error:
      'Este mensaje de error es deliberadamente largo para comprobar que se parte en varias líneas sin generar scroll horizontal a 320 píxeles.',
    children: <Input defaultValue="Carrera 123456789 número 98 76 54 apartamento 3210 torre 7" />,
  },
};
