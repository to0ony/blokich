import { normalizirajLiniju, odgovaraLiniji } from './grupa-linije';

describe('grupa-linije', () => {
  it('normalizira oznaku', () => {
    expect(normalizirajLiniju('Prič. 2')).toBe('PRIC2');
    expect(normalizirajLiniju(null)).toBe('');
  });

  it('pričuva hvata sve varijante', () => {
    const p = odgovaraLiniji('PRIČUVA');
    for (const l of ['PRIČUVA', 'PRIČ', 'PRIC.', 'pričuva 2', 'PRIČUVA1']) {
      expect(p(l)).toBe(true);
    }
    expect(p('SERVIS')).toBe(false);
    expect(p('109')).toBe(false);
    expect(odgovaraLiniji('pricuva')('PRIČ')).toBe(true);
  });

  it('servis hvata sve varijante', () => {
    const s = odgovaraLiniji('SERVIS');
    for (const l of ['SERVIS', 'SERVIS1', 'SERVIS 1A', 'Serv.']) {
      expect(s(l)).toBe(true);
    }
    expect(s('PRIČUVA')).toBe(false);
  });

  it('broj linije mora biti isti', () => {
    const l = odgovaraLiniji('109');
    expect(l('109')).toBe(true);
    expect(l('1090')).toBe(false);
    expect(l(undefined)).toBe(false);
  });
});
