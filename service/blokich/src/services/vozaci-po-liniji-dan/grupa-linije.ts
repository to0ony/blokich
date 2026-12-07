/**
 * Linije koje nisu broj: u službama pišu na više načina (PRIČUVA, PRIČ,
 * PRIC., SERVIS, SERVIS1…). Traži li se grupa, odgovaraju sve varijante.
 */
const GRUPE: Record<string, RegExp> = {
  PRICUVA: /^PRIC/,
  SERVIS: /^SERV/,
};

/** Velika slova bez dijakritika i bez razmaka/točaka: "Prič. 2" -> "PRIC2". */
export function normalizirajLiniju(linija: string | null | undefined): string {
  return (linija ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/Đ/gi, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Provjera odgovara li linija iz službe traženoj. Broj (npr. "109") mora
 * biti isti; "PRIČUVA" ili "SERVIS" hvata sve varijante te grupe.
 */
export function odgovaraLiniji(
  trazena: string,
): (linija?: string | null) => boolean {
  const grupa = GRUPE[normalizirajLiniju(trazena)];
  if (grupa) return (l) => grupa.test(normalizirajLiniju(l));
  const t = trazena.trim();
  return (l) => l === t;
}
