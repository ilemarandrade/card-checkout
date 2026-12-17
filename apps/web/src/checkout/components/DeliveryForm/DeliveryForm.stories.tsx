import type { Meta, StoryObj } from '@storybook/react';

import { FormHarness } from '@/checkout/testing/FormHarness';
import type { FormHarnessProps } from '@/checkout/testing/FormHarness';

import { DeliveryForm } from './DeliveryForm';

type StoryArgs = Pick<FormHarnessProps, 'values' | 'validateOnMount'> & { disabled?: boolean };

const filled = {
  fullName: 'Ana María Pérez',
  email: 'ana@correo.com',
  phone: '3001234567',
  addressLine: 'Calle 10 # 20-30, apto 401',
  city: 'Medellín',
  region: 'Antioquia',
};

const meta = {
  title: 'Organisms/DeliveryForm',
  component: DeliveryForm,
  render: ({ values, validateOnMount, disabled }: StoryArgs) => (
    <FormHarness values={values} validateOnMount={validateOnMount}>
      <DeliveryForm disabled={disabled} />
    </FormHarness>
  ),
  args: { disabled: false } as StoryArgs,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Filled: Story = { args: { values: filled } };

export const WithErrors: Story = {
  args: {
    values: { ...filled, fullName: '', email: 'ana@', phone: '2001234567', addressLine: '' },
    validateOnMount: true,
  },
};

export const Disabled: Story = { args: { values: filled, disabled: true } };

export const LongContent: Story = {
  args: {
    values: {
      fullName: 'María de los Ángeles Fernández-Rodríguez de la Santísima Trinidad',
      email: 'una.direccion.de.correo.muy.larga.para.revisar.el.desborde@dominio-largo.com',
      phone: '3001234567',
      addressLine:
        'Carrera 100 # 200-300, torre 5, apartamento 1204, conjunto residencial Los Almendros',
      city: 'San Andrés de Sotavento',
      region: 'Archipiélago de San Andrés, Providencia y Santa Catalina',
    },
  },
};
