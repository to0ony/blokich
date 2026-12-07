import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import { VozacStatsService } from '../../services/vozac-stats/vozac-stats.service';
import { TipPerioda } from '../../stats/vozac-stats.calculator';

@Controller('vozac-stats')
export class VozacStatsController {
  constructor(private readonly statsService: VozacStatsService) {}

  /** Sati svih vozača jednog perioda (bez imena) – za graf raspodjele. */
  @Get('raspodjela/:tip/:godina/:period')
  async raspodjela(
    @Param('tip') tip: string,
    @Param('godina') godina: string,
    @Param('period') period: string,
  ) {
    const g = Number(godina);
    const p = Number(period);
    if (
      !['tjedan', 'mjesec', 'godina'].includes(tip) ||
      !Number.isInteger(g) ||
      !Number.isInteger(p)
    ) {
      throw new BadRequestException('Neispravan period.');
    }
    return this.statsService.raspodjela(tip as TipPerioda, g, p);
  }

  @Get(':sluz_broj')
  async getStats(
    @Param('sluz_broj') sluzBroj: string,
    @Query('tip') tip: string = 'mjesec',
  ) {
    return this.statsService.dohvatiZaVozaca(
      sluzBroj,
      tip === 'tjedan' || tip === 'godina' ? tip : 'mjesec',
    );
  }
}
