import { formatarMoedaDecimal } from '../contratos.service';

describe('contratos.service (mobile)', () => {
  test('formata valores decimais sem perda de precisão', () => {
    expect(formatarMoedaDecimal('12345.67')).toBe('R$ 12.345,67');
    expect(formatarMoedaDecimal('-2400.00')).toBe('-R$ 2.400,00');
    expect(formatarMoedaDecimal('0')).toBe('R$ 0,00');
  });
});
