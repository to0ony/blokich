import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpParams } from '@angular/common/http';
import { ApiService } from './api.service';

export type TipPerioda = 'tjedan' | 'mjesec' | 'godina';

@Injectable({
  providedIn: 'root',
})
export class DriverStatsService {
  constructor(private api: ApiService) {}

  // Fetches weekly, monthly or yearly statistics for the logged-in driver (newest first)
  fetchDriverStats(tip: TipPerioda): Observable<any> {
    const sluzbeniBroj = sessionStorage.getItem('sluzbeniBroj');
    if (!sluzbeniBroj) {
      throw new Error(
        'Službeni broj nije pronađen u sessionStorage. Pokušajte se ponovno prijaviti.',
      );
    }

    const params = new HttpParams().set('tip', tip);
    return this.api.get(`vozac-stats/${sluzbeniBroj}`, params);
  }

  // Ukupni sati svih vozača jednog perioda (bez imena) – za graf raspodjele
  fetchRaspodjela(
    tip: TipPerioda,
    godina: number,
    period: number,
  ): Observable<{ sati: number[] }> {
    return this.api.get(`vozac-stats/raspodjela/${tip}/${godina}/${period}`);
  }
}
