import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '@/shared/ui/atoms/Button';
import { Text } from '@/shared/ui/atoms/Text';

import { SheetDialog } from './SheetDialog';

const noop = () => undefined;

const meta = {
  title: 'Templates/SheetDialog',
  component: SheetDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    step: 'Paso 2 de 2 · Resumen',
    title: 'Resumen de tu compra',
    titleId: 'sheet-dialog-title',
    onClose: noop,
    children: <Text>Contenido del diálogo.</Text>,
    footer: (
      <Button variant="primary" fullWidth>
        Continuar
      </Button>
    ),
  },
} satisfies Meta<typeof SheetDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const CloseDisabled: Story = { args: { closeDisabled: true } };

export const LongContent: Story = {
  args: {
    title: 'Un título extremadamente largo para comprobar que la cabecera no desborda a 320 px',
    children: (
      <>
        {Array.from({ length: 20 }, (_, index) => (
          <Text key={index}>Párrafo {index + 1} con contenido largo para forzar el scroll.</Text>
        ))}
      </>
    ),
  },
};
