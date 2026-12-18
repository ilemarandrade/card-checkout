import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';

import * as stories from './ExpiryCvcRow.stories';

const { Default, Filled, WithErrors, Disabled, LongContent } = composeStories(stories);

const expiry = () => screen.getByLabelText('Vence');
const cvc = () => screen.getByLabelText('CVC');

describe('ExpiryCvcRow', () => {
  it('hands each ref to its own input', () => {
    const expiryRef = createRef<HTMLInputElement>();
    const cvcRef = createRef<HTMLInputElement>();
    render(<Default expiryRef={expiryRef} cvcRef={cvcRef} />);
    expect(expiryRef.current).toBe(expiry());
    expect(cvcRef.current).toBe(cvc());
  });

  it('masks 1226 as 12/26 and emits it', () => {
    const onExpiryChange = jest.fn();
    render(<Default onExpiryChange={onExpiryChange} />);
    fireEvent.change(expiry(), { target: { value: '1226' } });
    expect(onExpiryChange).toHaveBeenCalledWith('12/26');
    expect(expiry()).toHaveValue('12/26');
  });

  it('keeps two digits without a slash', () => {
    const onExpiryChange = jest.fn();
    render(<Default onExpiryChange={onExpiryChange} />);
    fireEvent.change(expiry(), { target: { value: '12' } });
    expect(onExpiryChange).toHaveBeenCalledWith('12');
  });

  it('ignores non digits and extra characters in the expiry', () => {
    const onExpiryChange = jest.fn();
    render(<Default onExpiryChange={onExpiryChange} />);
    fireEvent.change(expiry(), { target: { value: '12/26ab99' } });
    expect(onExpiryChange).toHaveBeenCalledWith('12/26');
  });

  it('emits only digits for the CVC, up to 4', () => {
    const onCvcChange = jest.fn();
    render(<Default onCvcChange={onCvcChange} />);
    fireEvent.change(cvc(), { target: { value: '12a345' } });
    expect(onCvcChange).toHaveBeenCalledWith('1234');
  });

  it('sets autocomplete, keyboard and max length', () => {
    render(<Default />);
    expect(expiry()).toHaveAttribute('autocomplete', 'cc-exp');
    expect(cvc()).toHaveAttribute('autocomplete', 'cc-csc');
    expect(cvc()).toHaveAttribute('inputmode', 'numeric');
    expect(cvc()).toHaveAttribute('maxlength', '4');
  });

  it('shows the hints when there are no errors', () => {
    render(<Filled />);
    expect(screen.getByText('Mes/Año')).toBeInTheDocument();
    expect(screen.getByText('3 o 4 dígitos')).toBeInTheDocument();
  });

  it('marks each field invalid with its own alert', () => {
    render(<WithErrors />);
    expect(cvc()).toHaveAttribute('aria-invalid', 'true');
    expect(expiry()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });

  it('marks only the CVC invalid when only it has an error', () => {
    render(<Default errors={{ cvc: 'Error' }} />);
    expect(cvc()).toHaveAttribute('aria-invalid', 'true');
    expect(expiry()).not.toHaveAttribute('aria-invalid');
  });

  it('disables both fields', () => {
    render(<Disabled />);
    expect(expiry()).toBeDisabled();
    expect(cvc()).toBeDisabled();
  });

  it('renders long error messages', () => {
    render(<LongContent />);
    expect(screen.getAllByRole('alert')).toHaveLength(2);
  });

  it('reports blur of each field', () => {
    const onExpiryBlur = jest.fn();
    const onCvcBlur = jest.fn();
    render(<Default onExpiryBlur={onExpiryBlur} onCvcBlur={onCvcBlur} />);
    fireEvent.blur(expiry());
    expect(onExpiryBlur).toHaveBeenCalledTimes(1);
    expect(onCvcBlur).not.toHaveBeenCalled();
    fireEvent.blur(cvc());
    expect(onCvcBlur).toHaveBeenCalledTimes(1);
  });
});
