import { fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';

import { useFocusTrap } from './use-focus-trap';

function Harness({ onEscape }: { onEscape: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, { active: open, onEscape });
  return (
    <div>
      <button onClick={() => setOpen(true)}>Abrir</button>
      <button onClick={() => setOpen(false)}>Cerrar fuera</button>
      {open && (
        <div ref={ref}>
          <button>Primero</button>
          <input aria-label="Medio" />
          <button disabled>Deshabilitado</button>
          <button>Ultimo</button>
        </div>
      )}
    </div>
  );
}

function open() {
  const trigger = screen.getByText('Abrir');
  trigger.focus();
  fireEvent.click(trigger);
  return trigger;
}

describe('useFocusTrap', () => {
  it('focuses the first focusable element when activated', () => {
    render(<Harness onEscape={jest.fn()} />);
    open();
    expect(screen.getByText('Primero')).toHaveFocus();
  });

  it('wraps Tab from the last element to the first', () => {
    render(<Harness onEscape={jest.fn()} />);
    open();
    screen.getByText('Ultimo').focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByText('Primero')).toHaveFocus();
  });

  it('wraps Shift+Tab from the first element to the last', () => {
    render(<Harness onEscape={jest.fn()} />);
    open();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('Ultimo')).toHaveFocus();
  });

  it('keeps native Tab order in the middle', () => {
    render(<Harness onEscape={jest.fn()} />);
    open();
    const event = fireEvent.keyDown(document, { key: 'Tab' });
    expect(event).toBe(true);
  });

  it('pulls focus back inside when it escapes the container', () => {
    render(<Harness onEscape={jest.fn()} />);
    const trigger = open();
    trigger.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByText('Primero')).toHaveFocus();
  });

  it('calls onEscape on Escape', () => {
    const onEscape = jest.fn();
    render(<Harness onEscape={onEscape} />);
    open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it('ignores other keys', () => {
    const onEscape = jest.fn();
    render(<Harness onEscape={onEscape} />);
    open();
    fireEvent.keyDown(document, { key: 'a' });
    expect(onEscape).not.toHaveBeenCalled();
  });

  it('returns focus to the trigger when deactivated', () => {
    render(<Harness onEscape={jest.fn()} />);
    const trigger = open();
    fireEvent.click(screen.getByText('Cerrar fuera'));
    expect(trigger).toHaveFocus();
  });

  it('does nothing when inactive', () => {
    const onEscape = jest.fn();
    render(<Harness onEscape={onEscape} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onEscape).not.toHaveBeenCalled();
  });
});

function Empty() {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, { active: true });
  return <div ref={ref} />;
}

describe('useFocusTrap without focusable elements', () => {
  it('blocks Tab', () => {
    render(<Empty />);
    expect(fireEvent.keyDown(document, { key: 'Tab' })).toBe(false);
  });
});
