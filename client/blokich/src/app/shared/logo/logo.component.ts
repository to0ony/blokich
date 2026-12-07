import { Component } from '@angular/core';

/** Od 1. prosinca do Sveta tri kralja (6. siječnja) logo je božićni. */
export function jeBozicno(d = new Date()): boolean {
  const m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6);
}

/**
 * Blokich logo za svijetlu i tamnu temu; u blagdansko vrijeme božićni.
 * Visinu zadaje roditelj klasom na <app-logo> (npr. height: 24px).
 *
 * Božićne slike su više od običnog loga (kapa iznad, lampice preko slova),
 * pa se povećavaju i podižu tako da slova budu iste visine i na istom mjestu
 * kao u običnom logu, a kapa viri iznad zadane visine.
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <img [src]="svijetli" alt="Blokich" class="logo-svijetli" [class.xmas]="bozic" />
    <img [src]="tamni" alt="" aria-hidden="true" class="logo-tamni" [class.xmas]="bozic" />
  `,
  styles: `
    :host {
      display: inline-block;
      height: 24px;
    }
    img {
      display: block;
      height: 100%;
      width: auto;
    }
    /* Slova u izrezu: svijetli 28,2–97,1 %, tamni 20,0–97,8 % visine slike;
       obični logo: 1,8–94,5 % visine. */
    .logo-svijetli.xmas {
      height: 134.6%;
      transform: translateY(-26.8%);
    }
    .logo-tamni.xmas {
      height: 119.1%;
      transform: translateY(-18.5%);
    }
    .logo-tamni {
      display: none;
    }
    :host-context(.blokich-dark) {
      .logo-svijetli {
        display: none;
      }
      .logo-tamni {
        display: block;
      }
    }
  `,
})
export class LogoComponent {
  readonly bozic = jeBozicno();
  readonly svijetli = this.bozic
    ? 'assets/blokich_xmas_logo.png'
    : 'assets/blokich_logo.png';
  readonly tamni = this.bozic
    ? 'assets/blokich_xmas_logo_white.png'
    : 'assets/blokich_logo_white.png';
}
