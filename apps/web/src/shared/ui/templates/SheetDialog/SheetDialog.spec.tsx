import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';

import * as stories from './SheetDialog.stories';

const { Default, CloseDisabled } = composeStories(stories);

describe('SheetDialog', () => {
  it('renders a modal dialog named by its title, with the step and the footer', () => {
    render(<Default />);
    const dialog = screen.getByRole('dialog', { name: 'Resumen de tu compra' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Paso 2 de 2')).toBeInTheDocument();
    expect(screen.getByText('Contenido del diálogo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
  });

  it('closes from the button, Escape and the backdrop', () => {
    const onClose = jest.fn();
    const { container } = render(<Default onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(container.querySelector('[data-backdrop]')!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('does not close from the backdrop when closeOnBackdrop is false', () => {
    const onClose = jest.fn();
    const { container } = render(<Default onClose={onClose} closeOnBackdrop={false} />);
    fireEvent.click(container.querySelector('[data-backdrop]')!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('blocks every way out while closeDisabled', () => {
    const onClose = jest.fn();
    const { container } = render(<CloseDisabled onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(container.querySelector('[data-backdrop]')!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('wraps the content in a form when onSubmit is given', () => {
    const onSubmit = jest.fn((event) => event.preventDefault());
    render(<Default onSubmit={onSubmit} footer={<button type="submit">Enviar</button>} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
