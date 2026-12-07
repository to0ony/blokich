import { Component } from '@angular/core';

/** Od 1. prosinca do Sveta tri kralja (6. siječnja) logo nosi kapu. */
export function jeBozicno(d = new Date()): boolean {
  const m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6);
}

/**
 * Blokich logo za svijetlu i tamnu temu; u blagdansko vrijeme božićni.
 * Visinu zadaje roditelj klasom na <app-logo> (npr. height: 24px).
 */
@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <img [src]="svijetli" alt="Blokich" class="logo-svijetli" />
    <img [src]="tamni" alt="" aria-hidden="true" class="logo-tamni" />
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
  private readonly bozic = jeBozicno();
  readonly svijetli = this.bozic
    ? 'assets/blokich_xmas_logo.svg'
    : 'assets/blokich_logo.png';
  readonly tamni = this.bozic
    ? 'assets/blokich_xmas_logo_white.svg'
    : 'assets/blokich_logo_white.png';
}
