import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-resources',
  standalone: true,
  imports: [FormsModule, PageBannerComponent],
  template: `
    <app-page-banner
      badge="Documentation"
      title="Resources & Manuals"
      subtitle="User manuals, training materials, guidelines, and FAQs."
      image="assets/images/about-geotag.jpg"
    />
    <section class="py-5">
      <div class="container">
        <div class="mb-4">
          <input
            type="search"
            class="form-control"
            placeholder="Search manuals, guidelines, or FAQs..."
            [ngModel]="query()"
            (ngModelChange)="query.set($event)"
            aria-label="Search resources"
          />
        </div>
        <div class="row g-3">
          @for (doc of filteredDocs(); track doc.title) {
            <div class="col-md-6">
              <div class="brds-card p-3 d-flex justify-content-between align-items-center">
                <div>
                  <span class="badge bg-light text-dark border mb-1">{{ doc.category }}</span>
                  <h6 class="fw-bold mb-1" style="color: var(--brds-navy);">{{ doc.title }}</h6>
                  <small class="text-muted">{{ doc.desc }}</small>
                </div>
                <button type="button" class="btn btn-sm btn-outline-primary">
                  <i class="bi bi-file-earmark-text"></i> View
                </button>
              </div>
            </div>
          }
        </div>
      </div>
    </section>
  `
})
export class ResourcesComponent {
  readonly query = signal('');
  readonly docs = [
    { category: 'User Manual', title: 'Gram Panchayat Field Officer Guide', desc: 'Step-by-step instructions for GPS check-in and photo upload.' },
    { category: 'User Manual', title: 'Block & District Supervisor Handbook', desc: 'Task allocation, verification, and exception handling.' },
    { category: 'Training', title: 'Mobile App Field Visit Walkthrough', desc: 'Training presentation for field functionaries.' },
    { category: 'FAQ', title: 'Frequently Asked Questions', desc: 'Common queries regarding login, OTP, and GPS verification.' }
  ];

  filteredDocs() {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.docs;
    return this.docs.filter(d => d.title.toLowerCase().includes(q) || d.category.toLowerCase().includes(q));
  }
}
