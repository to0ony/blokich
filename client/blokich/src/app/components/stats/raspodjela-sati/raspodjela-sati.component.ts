import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

/** Približan broj stupaca histograma. */
const STUPACA = 12;
const KORACI = [1, 2, 2.5, 5, 10, 20, 25, 50, 100];

interface Stupac {
  od: number;
  do: number;
  broj: number;
  visina: number; // 0–100
  moj: boolean;
}

/** Histogram ukupnih sati svih vozača u periodu, s istaknutim tvojim stupcem. */
@Component({
  selector: 'app-raspodjela-sati',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './raspodjela-sati.component.html',
  styleUrls: ['./raspodjela-sati.component.scss'],
})
export class RaspodjelaSatiComponent implements OnChanges {
  /** Sati svih vozača (sortirano ili ne). */
  @Input() sati: number[] = [];
  /** Tvoji sati u istom periodu. */
  @Input() moji = 0;
  @Input() medijan: number | null = null;

  stupci: Stupac[] = [];
  oznake: { vrijednost: number; lijevo: number }[] = [];
  /** Položaj medijana i tebe na osi, 0–100 %. */
  medijanLijevo: number | null = null;
  mojiLijevo = 0;

  ngOnChanges(): void {
    const s = this.sati ?? [];
    if (!s.length) {
      this.stupci = [];
      return;
    }
    const min = Math.min(...s, this.moji);
    const max = Math.max(...s, this.moji);
    const grubi = Math.max(1, (max - min) / STUPACA);
    const korak =
      KORACI.find((k) => k >= grubi) ?? Math.ceil(grubi / 100) * 100;
    const pocetak = Math.floor(min / korak) * korak;
    const n = Math.max(1, Math.floor((max - pocetak) / korak) + 1);
    const kraj = pocetak + n * korak;

    const brojevi = new Array<number>(n).fill(0);
    const indeks = (v: number) =>
      Math.min(n - 1, Math.floor((v - pocetak) / korak));
    for (const v of s) brojevi[indeks(v)]++;
    const najvise = Math.max(...brojevi);
    const moj = indeks(this.moji);

    this.stupci = brojevi.map((broj, i) => ({
      od: pocetak + i * korak,
      do: pocetak + (i + 1) * korak,
      broj,
      visina: (broj / najvise) * 100,
      moj: i === moj,
    }));

    const pozicija = (v: number) => ((v - pocetak) / (kraj - pocetak)) * 100;
    // oznake osi na rubovima stupaca, najviše ~5
    const svaki = Math.ceil(n / 4);
    this.oznake = [];
    for (let i = 0; i <= n; i += svaki) {
      const v = pocetak + i * korak;
      this.oznake.push({ vrijednost: v, lijevo: pozicija(v) });
    }
    this.medijanLijevo = this.medijan === null ? null : pozicija(this.medijan);
    this.mojiLijevo = pozicija(this.moji);
  }

  vozaca(n: number): string {
    return n % 10 === 1 && n % 100 !== 11 ? 'vozač' : 'vozača';
  }

  sat(v: number): string {
    return Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');
  }

  // 156.78 -> "156:47"
  hhmm(h: number): string {
    const m = Math.round(h * 60);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  }
}
