import type { Meta, StoryObj } from '@storybook/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import { createAppStore } from '@/app/store';
import type { RootState } from '@/app/store';
import type { CheckoutState } from '@/checkout/store/checkout.slice';

import { PaymentModal } from './PaymentModal';
import type { PaymentModalProps } from './PaymentModal';
import { checkoutConfig } from '../../../../test/checkout-fixtures';

type StoryArgs = PaymentModalProps & { checkout?: Partial<CheckoutState> };

const base: CheckoutState = {
  step: 'PAYMENT_FORM',
  productId: 'prod-1',
  quantity: 1,
  customer: null,
  delivery: null,
  cardMeta: null,
  acceptance: null,
  idempotencyKey: null,
  config: checkoutConfig,
  configStatus: 'succeeded',
  configError: null,
  tokenizeStatus: 'idle',
  tokenizeError: null,
};

const savedCustomer = {
  fullName: 'Laura Gómez Restrepo',
  email: 'laura.gomez@correo.co',
  phone: '3001234567',
};
const savedDelivery = {
  addressLine: 'Calle 72 # 10-34, apto 501',
  city: 'Bogotá',
  region: 'Cundinamarca',
};

const meta = {
  title: 'Organisms/PaymentModal',
  component: PaymentModal,
  render: ({ checkout, open, onClose }: StoryArgs) => {
    const preloadedState: Partial<RootState> = { checkout: { ...base, ...checkout } };
    return (
      <Provider store={createAppStore(preloadedState)}>
        <MemoryRouter>
          <PaymentModal open={open} onClose={onClose} />
        </MemoryRouter>
      </Provider>
    );
  },
  args: {
    open: true,
    onClose: () => {
      // The story has no trigger to return to.
    },
  } as StoryArgs,
} satisfies Meta<StoryArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Tokenizing: Story = { args: { checkout: { tokenizeStatus: 'loading' } } };

export const TokenizeFailed: Story = { args: { checkout: { tokenizeStatus: 'failed' } } };

export const Recovered: Story = {
  args: { checkout: { customer: savedCustomer, delivery: savedDelivery } },
};

export const LoadingConfig: Story = {
  args: { checkout: { config: null, configStatus: 'loading' } },
};

export const ConfigFailed: Story = {
  args: { checkout: { config: null, configStatus: 'failed' } },
};

export const LongContent: Story = {
  args: {
    checkout: {
      tokenizeStatus: 'failed',
      customer: {
        fullName: 'María de los Ángeles Fernández-Rodríguez de la Santísima Trinidad',
        email: 'maria.de.los.angeles.fernandez.rodriguez.de.la.santisima.trinidad@correo.co',
        phone: '3001234567',
      },
      delivery: {
        addressLine:
          'Carrera 100 # 200-300, torre 5, apartamento 1204, conjunto residencial Los Alcázares de la Colina',
        city: 'San Juan de Pasto',
        region: 'Archipiélago de San Andrés, Providencia y Santa Catalina',
      },
    },
  },
};
