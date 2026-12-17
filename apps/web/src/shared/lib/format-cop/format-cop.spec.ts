import { formatCOP } from './format-cop';

const normalize = (value: string) => value.replace(/\s/g, ' ');

describe('formatCOP', () => {
  it('formats cents as pesos with thousands separator and currency symbol', () => {
    const result = normalize(formatCOP(11300000));
    expect(result).toContain('113.000');
    expect(result).toContain('$');
  });

  it('formats zero', () => {
    expect(formatCOP(0)).toContain('0');
  });

  it('drops decimals', () => {
    expect(formatCOP(11300050)).not.toContain(',');
  });
});
