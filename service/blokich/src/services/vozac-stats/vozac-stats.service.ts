import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Disponent } from '../../schemas/disponent.schema';
import { Sluzba } from '../../schemas/sluzba.schema';
import { Godisnji } from '../../schemas/godisnji.schema';
import { VozacStats } from '../../schemas/vozac-stats.schema';
import { ZamjenePrimjenaService } from '../zamjene/zamjene-primjena.service';
import {
  DisponentUlaz,
  Opseg,
  SluzbaRed,
  TipPerioda,
  VozacStatsPeriod,
  godineTjedna,
  izgradiDane,
  izracunajStatistike,
  opsegZaGodinu,
  opsegZaTjedan,
} from '../../stats/vozac-stats.calculator';
import { usporedba } from '../../stats/usporedba-vozaca';

/** Godišnja statistika čeka da prestanu promjene (npr. niz zamjena). */
const GODINA_ODGODA_MS = 30_000;
/** Sati svih vozača po periodu – mijenjaju se samo pri preračunu. */
const SATI_CACHE_MS = 10 * 60 * 1000;

/**
 * Povećaj kad se promijeni oblik spremljene statistike – svi periodi se
 * jednom preračunaju pri startu. 2: sve linije umjesto top 5.
 */
const IZRACUN = 2;
/** Koliko dokumenata ide u jedan bulkWrite. */
const SPREMI_PO = 500;

const LIMIT: Record<TipPerioda, number> = {
  tjedan: 104,
  mjesec: 36,
  godina: 10,
};

type SatiPoPeriodu = Map<string, number[]>;
const kljucPerioda = (godina: number, period: number) => `${godina}-${period}`;

@Injectable()
export class VozacStatsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(VozacStatsService.name);
  private readonly godineNaCekanju = new Map<
    number,
    ReturnType<typeof setTimeout>
  >();
  private readonly satiCache = new Map<
    string,
    { do: number; sati: Promise<SatiPoPeriodu> }
  >();

  constructor(
    @InjectModel(Disponent.name)
    private readonly disponentModel: Model<Disponent>,
    @InjectModel(Sluzba.name)
    private readonly sluzbaModel: Model<Sluzba>,
    @InjectModel(Godisnji.name)
    private readonly godisnjiModel: Model<Godisnji>,
    @InjectModel(VozacStats.name)
    private readonly statsModel: Model<VozacStats>,
    private readonly zamjene: ZamjenePrimjenaService,
  ) {}

  /**
   * U pozadini: stara verzija izračuna → preračun svega; inače godine bez
   * godišnje statistike i tekuća godina.
   */
  onApplicationBootstrap(): void {
    void this.pokreni().catch((err) =>
      this.logger.error('Greška pri dopuni statistike', err),
    );
  }

  private async pokreni() {
    const zastarjelo = await this.statsModel.exists({
      izracun: { $ne: IZRACUN },
    });
    if (zastarjelo) await this.preracunajSve();
    else await this.dopuniGodine();
  }

  /** Svi tjedni, mjeseci i godine iz svih disponenata odjednom. */
  async preracunajSve(): Promise<number> {
    this.logger.log('Preračunavam svu statistiku vozača…');
    const broj = await this.izracunaj();
    // periodi kojih više nema u disponentima – da se preračun ne ponavlja
    await this.statsModel.updateMany(
      { izracun: { $ne: IZRACUN } },
      { $set: { izracun: IZRACUN } },
    );
    this.logger.log(`Preračunato ${broj} statistika (svi periodi)`);
    return broj;
  }

  private async dopuniGodine() {
    const tjedni = await this.disponentModel
      .find({}, { godina: 1, brojTjedna: 1 })
      .lean();
    const godine = new Set(
      tjedni.flatMap((t) => godineTjedna(t.godina, t.brojTjedna)),
    );
    // Tekuća godina uvijek: restart (deploy) poništi odgođeni preračun.
    const tekuca = new Date().getFullYear();
    for (const godina of [...godine].sort()) {
      const postoji =
        godina !== tekuca &&
        (await this.statsModel.exists({ tip: 'godina', godina }));
      if (!postoji) await this.preracunajGodinu(godina);
    }
  }

  // Poziva se nakon uploada disponenta – preračunava taj tjedan i mjesece koje dotiče
  async preracunajTjedan(godina: number, brojTjedna: number): Promise<number> {
    const { opseg, potrebniTjedni } = opsegZaTjedan(godina, brojTjedna);
    const broj = await this.izracunaj(opseg, potrebniTjedni);
    this.logger.log(
      `Preračunato ${broj} statistika za tjedan ${brojTjedna}/${godina}`,
    );
    // Godina učitava ~53 tjedna – ne usporava upload ni zamjenu.
    for (const g of godineTjedna(godina, brojTjedna)) this.zakaziGodinu(g);
    return broj;
  }

  async preracunajGodinu(godina: number): Promise<number> {
    const { opseg, potrebniTjedni } = opsegZaGodinu(godina);
    const broj = await this.izracunaj(opseg, potrebniTjedni);
    this.logger.log(`Preračunato ${broj} godišnjih statistika za ${godina}`);
    return broj;
  }

  private zakaziGodinu(godina: number) {
    clearTimeout(this.godineNaCekanju.get(godina));
    const t = setTimeout(() => {
      this.godineNaCekanju.delete(godina);
      this.preracunajGodinu(godina).catch((err) =>
        this.logger.error(`Greška pri godišnjoj statistici ${godina}`, err),
      );
    }, GODINA_ODGODA_MS);
    t.unref?.();
    this.godineNaCekanju.set(godina, t);
  }

  /** Bez opsega: svi periodi iz svih disponenata. */
  private async izracunaj(
    opseg?: Opseg,
    potrebniTjedni?: { godina: number; tjedan: number }[],
  ): Promise<number> {
    const filter = potrebniTjedni
      ? {
          $or: potrebniTjedni.map((t) => ({
            godina: t.godina,
            brojTjedna: t.tjedan,
          })),
        }
      : {};
    const disponenti = (await this.disponentModel
      .find(filter)
      .lean()) as unknown as DisponentUlaz[];
    await this.zamjene.primijeniSve(disponenti);

    const verzije = [
      ...new Set(disponenti.map((d) => d.verzija_sluzbe).filter(Boolean)),
    ] as string[];
    const sluzbeDokumenti = await this.sluzbaModel
      .find({ verzija: { $in: verzije } })
      .lean();

    const sluzbePoVerziji = new Map<string, SluzbaRed[]>();
    for (const dok of sluzbeDokumenti) {
      const lista = sluzbePoVerziji.get(dok.verzija) ?? [];
      lista.push(...((dok.sluzbe as SluzbaRed[]) || []));
      sluzbePoVerziji.set(dok.verzija, lista);
    }

    const stats = izracunajStatistike(
      izgradiDane(disponenti, sluzbePoVerziji),
      opseg,
    );
    await this.spremi(stats);
    return stats.length;
  }

  private async spremi(stats: VozacStatsPeriod[]) {
    if (!stats.length) return;
    const izracunato = new Date();
    // u komadima – kod preračuna svega ima desetke tisuća dokumenata
    for (let i = 0; i < stats.length; i += SPREMI_PO) {
      await this.statsModel.bulkWrite(
        stats.slice(i, i + SPREMI_PO).map((s) => ({
          replaceOne: {
            filter: {
              radnik: s.radnik,
              tip: s.tip,
              godina: s.godina,
              period: s.period,
            },
            replacement: { ...s, izracunato, izracun: IZRACUN },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }
    this.satiCache.clear();
  }

  /**
   * Sortirani ukupni sati svih vozača s barem jednim radnim danom (isti
   * skup kao kod ranga), po periodu "godina-period".
   */
  private satiSvih(tip: TipPerioda, godine: number[]): Promise<SatiPoPeriodu> {
    const kljuc = `${tip}:${[...new Set(godine)].sort().join(',')}`;
    const sad = Date.now();
    const c = this.satiCache.get(kljuc);
    if (c && c.do > sad) return c.sati;

    const sati = this.statsModel
      .aggregate<{ _id: { godina: number; period: number }; sati: number[] }>([
        { $match: { tip, godina: { $in: godine }, radniDani: { $gt: 0 } } },
        {
          $group: {
            _id: { godina: '$godina', period: '$period' },
            sati: { $push: '$ukupniSati' },
          },
        },
      ])
      .then(
        (grupe) =>
          new Map(
            grupe.map((g) => [
              kljucPerioda(g._id.godina, g._id.period),
              g.sati.sort((a, b) => a - b),
            ]),
          ),
      );
    sati.catch(() => this.satiCache.delete(kljuc));
    this.satiCache.set(kljuc, { do: sad + SATI_CACHE_MS, sati });
    return sati;
  }

  /** Ukupni sati svih vozača jednog perioda, sortirano (bez imena). */
  async raspodjela(tip: TipPerioda, godina: number, period: number) {
    const sati = (await this.satiSvih(tip, [godina])).get(
      kljucPerioda(godina, period),
    );
    return { tip, godina, period, sati: sati ?? [] };
  }

  async dohvatiZaVozaca(radnik: string, tip: TipPerioda) {
    // Prošla godina bez disponenta za svaki dan (npr. 2025., kad je uvoz
    // počeo usred godine) dala bi krive brojke – ne prikazuje se.
    const filter =
      tip === 'godina'
        ? {
            radnik,
            tip,
            $or: [
              { potpun: true },
              { godina: { $gte: new Date().getFullYear() } },
            ],
          }
        : { radnik, tip };
    const periodi: any[] = await this.statsModel
      .find(filter, { _id: 0, __v: 0 })
      .sort({ godina: -1, period: -1 })
      .limit(LIMIT[tip])
      .lean();

    // medijan i prosjek svih vozača za svaki period (graf sati)
    const sviSati = await this.satiSvih(
      tip,
      periodi.map((p) => p.godina),
    ).catch((err) => {
      this.logger.warn(`Usporedba s vozačima nedostupna: ${err?.message}`);
      return new Map() as SatiPoPeriodu;
    });
    for (const p of periodi) {
      p.usporedba = usporedba(
        sviSati.get(kljucPerioda(p.godina, p.period)) ?? [],
      );
    }

    // imena kolega iz najnovijeg popisa radnika
    const brojevi = [
      ...new Set(
        periodi.flatMap((p) => (p.kolege || []).map((k: any) => k.radnik)),
      ),
    ] as string[];
    const imena = await this.mapaImena(brojevi);
    for (const p of periodi) {
      p.kolege = (p.kolege || []).map((k: any) => ({
        ...k,
        ime_prezime: imena.get(Number(k.radnik)) ?? null,
      }));
    }

    return { radnik, tip, periodi };
  }

  private async mapaImena(brojevi: string[]): Promise<Map<number, string>> {
    const mapa = new Map<number, string>();
    if (!brojevi.length) return mapa;

    const trazeni = new Set(brojevi.map(Number));
    const najnoviji = await this.godisnjiModel
      .findOne({}, { 'vozaci.sluz_broj': 1, 'vozaci.ime_prezime': 1 })
      .sort({ createdAt: -1 })
      .lean();

    for (const v of najnoviji?.vozaci || []) {
      const broj = Number(v.sluz_broj);
      if (trazeni.has(broj) && v.ime_prezime && v.ime_prezime !== '?') {
        mapa.set(broj, v.ime_prezime);
      }
    }
    return mapa;
  }
}
