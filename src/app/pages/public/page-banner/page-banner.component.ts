import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-banner',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page-banner position-relative overflow-hidden text-white py-5">
      <div class="banner-bg" [style.background-image]="'url(' + image + ')'" aria-hidden="true"></div>
      <div class="banner-overlay" aria-hidden="true"></div>
      <div class="container position-relative py-2">
        <nav aria-label="breadcrumb" class="mb-2">
          <ol class="breadcrumb mb-0 small">
            <li class="breadcrumb-item">
              <a routerLink="/" class="text-white-50 text-decoration-none">Home</a>
            </li>
            <li class="breadcrumb-item active text-warning fw-semibold" aria-current="page">{{ title }}</li>
          </ol>
        </nav>
        <span class="badge bg-white bg-opacity-10 border border-white border-opacity-25 text-white mb-2">{{ badge }}</span>
        <h1 class="fw-bold mb-1">{{ title }}</h1>
        <p class="text-white-50 mb-0" style="max-width: 680px;">{{ subtitle }}</p>
      </div>
    </section>
  `,
  styles: [`
    .page-banner {
      background-color: var(--brds-navy);
    }
    .banner-bg {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
      opacity: 0.35;
    }
    .banner-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(95deg, rgba(7, 54, 91, 0.95) 0%, rgba(16, 92, 145, 0.78) 100%);
    }
    .breadcrumb-item + .breadcrumb-item::before {
      color: rgba(255, 255, 255, 0.5);
    }
  `]
})
export class PageBannerComponent {
  @Input({ required: true }) title = '';
  @Input() subtitle = '';
  @Input() badge = 'BRDS-Govt. of Bihar';
  @Input() image = 'assets/images/hero-officer.jpg';
}
