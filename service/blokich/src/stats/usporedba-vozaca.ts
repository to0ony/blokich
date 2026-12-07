// Usporedba s ostalim vozačima u periodu: medijan, prosjek i raspodjela sati.

export interface UsporedbaPerioda {
  /** Broj vozača s barem jednim radnim danom (isto kao kod ranga). */
  n: number;
  medijan: number;
  prosjek: number;
}

const zaokruzi = (n: number) => Math.round(n * 100) / 100;

/** Medijan i prosjek; `vrijednosti` ne moraju biti sortirane. */
export function usporedba(vrijednosti: number[]): UsporedbaPerioda | null {
  if (!vrijednosti.length) return null;
  const s = [...vrijednosti].sort((a, b) => a - b);
  const sred = Math.floor(s.length / 2);
  const medijan = s.length % 2 ? s[sred] : (s[sred - 1] + s[sred]) / 2;
  const prosjek = s.reduce((a, b) => a + b, 0) / s.length;
  return {
    n: s.length,
    medijan: zaokruzi(medijan),
    prosjek: zaokruzi(prosjek),
  };
}
