import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [PageBannerComponent, RouterLink],
  template: `
    <app-page-banner
      badge="About BRDS"
      title="About the Initiative"
      subtitle="BRDS-Govt. of Bihar is a digital field visit monitoring platform designed to strengthen ground-level governance and accountability."
      image="assets/images/about-geotag.jpg"
    />

    <!-- About the Initiative -->
    <section id="about-initiative" class="section-padding bg-white">
      <div class="section-bg-layer" style="background-image: url('/assets/images/about-geotag.jpg');" aria-hidden="true"></div>
      <div class="container">
        <div class="row align-items-center g-5">
          <div class="col-lg-5">
            <div class="about-visual-wrapper position-relative">
              <div class="about-photo-frame">
                <img
                  src="assets/images/about-geotag.jpg"
                  alt="Field officer conducting geo-tagged inspection in Bihar"
                  class="about-photo"
                  loading="lazy"
                />
              </div>

              <div class="about-mini-phone">
                <div class="mini-phone-header">
                  <i class="bi bi-phone-fill me-1"></i> Field App Sync
                </div>
                <div class="mini-phone-body">
                  <div class="mini-row">
                    <i class="bi bi-geo-alt-fill text-orange"></i>
                    <span>Panchayat Verified</span>
                  </div>
                  <div class="mini-row">
                    <i class="bi bi-patch-check-fill text-success"></i>
                    <span>Timestamp Locked</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-7">
            <span class="brds-badge brds-badge-light mb-3">About the Initiative</span>
            <h2 class="section-heading mb-3">
              Strengthening Field-Level Implementation Through Digital Monitoring.
            </h2>
            <p class="section-body mb-4">
              The BRDS Digital Field Visit Monitoring System replaces manual paper-based reporting with a
              transparent, verifiable digital workflow. Every field inspection is authenticated with GPS coordinates,
              real-time timestamps, and on-site photographic evidence.
            </p>

            <div class="row g-3">
              @for (item of aboutHighlights; track item.title) {
                <div class="col-sm-6">
                  <div class="about-info-card">
                    <div class="info-icon-box" [attr.data-color]="item.color">
                      <i class="bi" [class]="item.icon"></i>
                    </div>
                    <h3 class="card-heading mb-0">{{ item.title }}</h3>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Key Features -->
    <section class="section-padding bg-light-blue features-section">
      <div class="section-bg-layer" style="background-image: url('/images/banner.png');" aria-hidden="true"></div>
      <div class="floating-blob blob-1" aria-hidden="true"></div>
      <div class="floating-blob blob-2" aria-hidden="true"></div>
      <div class="container">
        <div class="text-center mx-auto mb-5 section-header-center">
          <span class="brds-badge brds-badge-light mb-3">Key Features</span>
          <h2 class="section-heading mb-2">A Comprehensive Platform for Field Visit Management.</h2>
          <p class="section-body mb-0">
            Purpose-built capabilities to streamline field inspections, evidence collection<br>and administrative review.
          </p>
        </div>

        <div class="row g-3 row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-6">
          @for (feature of features; track feature.title; let i = $index) {
            <div class="col">
              <div class="feature-card h-100 d-flex flex-column" [attr.data-accent]="feature.color">
                <div class="feature-icon-wrap mb-3" [attr.data-accent]="feature.color">
                  <i class="bi" [class]="feature.icon"></i>
                </div>
                <h3 class="card-heading mb-2">{{ feature.title }}</h3>
                <p class="feature-desc mb-3 flex-grow-1">{{ feature.desc }}</p>
                <div class="feature-ticket-divider" aria-hidden="true"></div>
                <div class="feature-ticket-footer">
                  <span class="ticket-tag">0{{ i + 1 }}</span>
                  <a routerLink="/about" class="ticket-link">Details <i class="bi bi-arrow-right-short"></i></a>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>
  `,
  styleUrl: '../home/home.component.css'
})
export class AboutComponent {
  readonly aboutHighlights = [
    { icon: 'bi-shield-check', title: 'Greater Accountability', color: 'green' },
    { icon: 'bi-eye', title: 'Higher Transparency', color: 'blue' },
    { icon: 'bi-database-check', title: 'Reliable Data Integrity', color: 'teal' },
    { icon: 'bi-gear-wide-connected', title: 'Reduced Operational Irregularities', color: 'green' }
  ];

  readonly features = [
    { icon: 'bi-geo-alt-fill', title: 'Geo-Tagged Visits', desc: 'Location-based verification with GPS coordinates.', color: 'saffron' },
    { icon: 'bi-clock-history', title: 'Time-Stamped Tracking', desc: 'Digital check-in and check-out with timestamps.', color: 'blue' },
    { icon: 'bi-camera-fill', title: 'Photo Documentation', desc: 'Upload on-site photos and supporting documents.', color: 'green' },
    { icon: 'bi-calendar2-check', title: 'Visit Scheduling', desc: 'Plan inspections, assign targets and track achievements.', color: 'teal' },
    { icon: 'bi-bell-fill', title: 'Automated Alerts', desc: 'Reminders for pending and overdue visits.', color: 'saffron' },
    { icon: 'bi-bar-chart-line-fill', title: 'MIS & Analytics', desc: 'Consolidated reports, dashboards and exportable summaries.', color: 'green' }
  ];
}
