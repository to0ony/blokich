import { usporedba } from './usporedba-vozaca';

describe('usporedba-vozaca', () => {
  it('neparan broj vozača', () => {
    expect(usporedba([170, 100, 160])).toEqual({
      n: 3,
      medijan: 160,
      prosjek: 143.33,
    });
  });

  it('paran broj vozača', () => {
    expect(usporedba([10, 40, 20, 30])).toEqual({
      n: 4,
      medijan: 25,
      prosjek: 25,
    });
  });

  it('bez vozača', () => {
    expect(usporedba([])).toBeNull();
  });
});
