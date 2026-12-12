import { Component } from '@angular/core';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-features',
  standalone: true,
  imports: [PageBannerComponent],
  template: `
    <app-page-banner
      badge="Capabilities"
      title="Platform Features"
      subtitle="Comprehensive digital tools for field verification and administrative supervision."
      image="assets/images/hero-officer.jpg"
    />
    <section class="py-5">
      <div class="container">
        <div class="row g-4">
          @for (item of items; track item.title) {
            <div class="col-md-6 col-lg-4">
              <div class="brds-card p-4 h-100">
                <i class="bi {{ item.icon }} fs-2 text-primary mb-3 d-block"></i>
                <h5 class="fw-bold" style="color: var(--brds-navy);">{{ item.title }}</h5>
                <p class="text-muted small mb-0">{{ item.desc }}</p>
              </div>
            </div>
          }
        </div>
      </div>
    </section>
  `
})
export class FeaturesComponent {
  readonly items = [
    { icon: 'bi-geo-alt-fill', title: 'Geo-Tagging', desc: 'Captures accurate latitude and longitude coordinates during field check-in.' },
    { icon: 'bi-clock-history', title: 'Time-Stamped Tracking', desc: 'Logs exact check-in and check-out timestamps for every visit.' },
    { icon: 'bi-camera-fill', title: 'Photo Documentation', desc: 'Attach verified site photographs with task and visit references.' },
    { icon: 'bi-calendar2-week', title: 'Visit Scheduling', desc: 'Daily, weekly, and monthly inspection calendars with priority flags.' },
    { icon: 'bi-bell-fill', title: 'Automated Alerts', desc: 'Instant notifications for overdue tasks, pending reviews, and exceptions.' },
    { icon: 'bi-graph-up-arrow', title: 'MIS Analytics', desc: 'Role-specific KPIs, target vs achievement charts, and exportable reports.' }
  ];
}
