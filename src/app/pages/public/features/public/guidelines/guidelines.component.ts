import { Component } from '@angular/core';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-guidelines',
  standalone: true,
  imports: [PageBannerComponent],
  template: `
    <app-page-banner
      badge="Resources &amp; SOPs"
      title="Resources"
      subtitle="Official Standard Operating Procedures, user manuals, and departmental resources for BRDS – Govt. of Bihar."
      image="assets/images/about-geotag.jpg"
    />

    <section class="py-5 position-relative overflow-hidden" style="background-color: #F4F8FC;">
      <div class="container position-relative z-2">
        <!-- 3 Core SOP Cards -->
        <div class="row g-4 mb-4">
          @for (sop of sopCards; track sop.title) {
            <div class="col-md-4">
              <div class="brds-card p-4 h-100 d-flex flex-column">
                <div class="d-flex align-items-center gap-3 mb-3">
                  <span
                    class="d-inline-flex align-items-center justify-content-center rounded-3 text-white flex-shrink-0"
                    [style.background]="sop.bg"
                    style="width: 44px; height: 44px;"
                  >
                    <i class="bi" [class]="sop.icon"></i>
                  </span>
                  <h5 class="fw-bold mb-0" style="color: #0D3558;">{{ sop.title }}</h5>
                </div>
                <p class="small text-muted mb-3 flex-grow-1">{{ sop.desc }}</p>
                <div class="pt-2 border-top d-flex justify-content-between align-items-center small fw-semibold" style="color: #17618B;">
                  <span>{{ sop.code }}</span>
                  <span><i class="bi bi-check-circle-fill text-success me-1"></i>Mandatory</span>
                </div>
              </div>
            </div>
          }
        </div>

        <!-- Departmental Documents & Compliance -->
        <div class="row g-4">
          <div class="col-lg-7">
            <div class="brds-card p-4 h-100">
              <h5 class="fw-bold mb-3" style="color: #0D3558;">
                <i class="bi bi-file-earmark-pdf-fill text-danger me-2"></i>Official Circulars &amp; Reference PDFs
              </h5>
              <div class="d-flex flex-column gap-3">
                @for (doc of circulars; track doc.title) {
                  <div class="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 p-3 rounded-3" style="background: #F4F8FC; border: 1px solid #DFE8F0;">
                    <div>
                      <div class="fw-bold small" style="color: #103858;">{{ doc.title }}</div>
                      <div class="text-muted" style="font-size: 12px;">{{ doc.meta }}</div>
                    </div>
                    <a [href]="doc.url" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary flex-shrink-0">
                      <i class="bi bi-box-arrow-up-right me-1"></i>Open PDF
                    </a>
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="col-lg-5">
            <div class="brds-card p-4 h-100">
              <h5 class="fw-bold mb-3" style="color: #0D3558;">
                <i class="bi bi-clipboard2-check-fill text-success me-2"></i>Field Officer Checklist
              </h5>
              <ul class="list-unstyled small mb-0 d-flex flex-column gap-2">
                @for (item of checklist; track item) {
                  <li class="d-flex align-items-start gap-2">
                    <i class="bi bi-check2-circle text-success mt-1"></i>
                    <span style="color: #526579;">{{ item }}</span>
                  </li>
                }
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  `
})
export class GuidelinesComponent {
  readonly sopCards = [
    {
      title: 'Field Visit Protocol',
      desc: 'Officers must initiate check-in at the designated Gram Panchayat site within the scheduled inspection window.',
      icon: 'bi-geo-alt-fill',
      code: 'SOP-01',
      bg: 'linear-gradient(135deg, #0D3558, #17618B)'
    },
    {
      title: 'Photo & Evidence Rules',
      desc: 'Capture clear on-site photographs with embedded GPS coordinates and timestamp metadata before check-out.',
      icon: 'bi-camera-fill',
      code: 'SOP-02',
      bg: 'linear-gradient(135deg, #F39A27, #df8716)'
    },
    {
      title: 'Supervisory Verification',
      desc: 'Block and District officers review submitted evidence within 48 hours and flag exceptions for follow-up.',
      icon: 'bi-shield-check',
      code: 'SOP-03',
      bg: 'linear-gradient(135deg, #15945B, #0e7446)'
    }
  ];

  readonly circulars = [
    {
      title: 'Departmental Components & Implementation Framework',
      meta: 'Rural Development Department • Official PDF',
      url: '/pdf/JJH_ComponentsDept.pdf'
    },
    {
      title: 'MIS & GIS Field Monitoring Guidelines',
      meta: 'BRDS Technical Cell • Official PDF',
      url: '/pdf/JJH_MIS_GIS.pdf'
    }
  ];

  readonly checklist = [
    'Enable high-accuracy GPS on mobile device prior to site arrival.',
    'Complete geo-tagged check-in at the inspection location.',
    'Upload at least two clear on-site photographs with remarks.',
    'Verify timestamp lock and submit check-out before leaving.',
    'Review supervisory feedback and resolve red-flag items promptly.'
  ];
}
