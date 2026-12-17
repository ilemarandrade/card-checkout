import { deliverySchema } from './delivery.schema';

const valid = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  addressLine: 'Calle 1 # 2-3',
  city: 'Bogotá',
  region: 'Cundinamarca',
  acceptTerms: true,
};

function messages(input: Record<string, unknown>): Record<string, string> {
  const result = deliverySchema.safeParse(input);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]));
}

describe('deliverySchema', () => {
  it('accepts valid delivery data', () => {
    expect(deliverySchema.safeParse(valid).success).toBe(true);
  });

  it('rejects an invalid mobile', () => {
    expect(messages({ ...valid, phone: '2001234567' }).phone).toBe('Celular inválido');
  });

  it('rejects an invalid email', () => {
    expect(messages({ ...valid, email: 'ana@' }).email).toBe('Email inválido');
  });

  it('requires text fields of 2 to 120 characters', () => {
    expect(messages({ ...valid, city: 'a' }).city).toBe('Campo obligatorio');
    expect(messages({ ...valid, fullName: ' ' }).fullName).toBe('Campo obligatorio');
    expect(messages({ ...valid, addressLine: 'a'.repeat(121) }).addressLine).toBe(
      'Campo obligatorio',
    );
    expect(messages({ ...valid, region: '' }).region).toBe('Campo obligatorio');
  });

  it('requires accepting the terms', () => {
    expect(messages({ ...valid, acceptTerms: false }).acceptTerms).toBe('Campo obligatorio');
  });
});
