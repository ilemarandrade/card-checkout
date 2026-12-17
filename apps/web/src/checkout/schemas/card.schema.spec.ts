import { cardSchema } from './card.schema';

const valid = {
  number: '4242424242424242',
  holder: 'Ana Pérez',
  expiry: '12/99',
  cvc: '123',
  installments: 1,
};

function messages(input: Record<string, unknown>): Record<string, string> {
  const result = cardSchema.safeParse(input);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]));
}

describe('cardSchema', () => {
  it('accepts a valid card', () => {
    expect(cardSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts a number with dashes', () => {
    expect(cardSchema.safeParse({ ...valid, number: '4242-4242-4242-4242' }).success).toBe(true);
  });

  it('rejects unsupported brands', () => {
    expect(messages({ ...valid, number: '378282246310005' }).number).toBe(
      'Solo aceptamos VISA y Mastercard',
    );
  });

  it('rejects numbers failing Luhn', () => {
    expect(messages({ ...valid, number: '4242424242424241' }).number).toBe(
      'Revisa el número de la tarjeta.',
    );
  });

  it('rejects numbers with wrong length', () => {
    expect(messages({ ...valid, number: '4242' }).number).toBe('Revisa el número de la tarjeta.');
    expect(messages({ ...valid, number: '' }).number).toBe('Revisa el número de la tarjeta.');
  });

  it('validates the holder', () => {
    expect(messages({ ...valid, holder: ' a ' }).holder).toBe('Campo obligatorio');
    expect(messages({ ...valid, holder: 'a'.repeat(61) }).holder).toBe('Campo obligatorio');
  });

  it('rejects expired cards', () => {
    expect(messages({ ...valid, expiry: '01/20' }).expiry).toBe('La tarjeta está vencida.');
  });

  it('rejects empty or invalid expiry as required', () => {
    expect(messages({ ...valid, expiry: '13/30' }).expiry).toBe('Campo obligatorio');
    expect(messages({ ...valid, expiry: '' }).expiry).toBe('Campo obligatorio');
  });

  it('validates the cvc', () => {
    expect(messages({ ...valid, cvc: '12' }).cvc).toBe('El CVC tiene 3 o 4 dígitos.');
    expect(cardSchema.safeParse({ ...valid, cvc: '1234' }).success).toBe(true);
  });

  it('accepts only 1, 3, 6 or 12 installments', () => {
    expect(cardSchema.safeParse({ ...valid, installments: 2 }).success).toBe(false);
    for (const installments of [1, 3, 6, 12]) {
      expect(cardSchema.safeParse({ ...valid, installments }).success).toBe(true);
    }
  });
});
