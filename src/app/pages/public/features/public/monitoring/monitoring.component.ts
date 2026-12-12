import { Component } from '@angular/core';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-monitoring',
  standalone: true,
  imports: [PageBannerComponent],
  template: `
    <app-page-banner
      badge="Supervision"
      title="Monitoring & Verification"
      subtitle="End-to-end visibility from field execution to state-level oversight."
      image="assets/images/about-geotag.jpg"
    />
    <section class="py-5">
      <div class="container">
        <div class="row g-4">
          <div class="col-md-6">
            <div class="brds-card p-4 h-100">
              <h5 class="fw-bold" style="color: var(--brds-navy);">Visit Tracking & Verification</h5>
              <p class="text-muted small mb-0">
                Every field visit is tracked from assignment to completion. Supervisors at Block and District levels
                review geo-tagged evidence, timestamps, and checklists before marking visits as verified.
              </p>
            </div>
          </div>
          <div class="col-md-6">
            <div class="brds-card p-4 h-100">
              <h5 class="fw-bold" style="color: var(--brds-navy);">Administrative Supervision</h5>
              <p class="text-muted small mb-0">
                Exception and red-flag monitoring highlights overdue visits, missing evidence, and low-performing
                areas for timely administrative intervention.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  `
})
export class MonitoringComponent {}
