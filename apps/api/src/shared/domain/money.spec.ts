import { Money } from './money';

describe('Money', () => {
  it.each([-1, 1.5, Number.NaN])('rechaza %p', (cents) => {
    const r = Money.ofCents(cents);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('VALIDATION');
  });

  it('acepta cero y enteros positivos', () => {
    const r = Money.ofCents(0);
    expect(r.ok && r.value.cents).toBe(0);
    const r2 = Money.ofCents(150000);
    expect(r2.ok && r2.value.cents).toBe(150000);
  });
});
