import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [FormsModule, PageBannerComponent],
  template: `
    <app-page-banner
      badge="Helpdesk"
      title="Contact & Technical Support"
      subtitle="Reach out to the BRDS-Govt. of Bihar technical helpdesk."
      image="assets/images/hero-officer.jpg"
    />
    <section class="py-5">
      <div class="container">
        <div class="row g-4">
          <div class="col-lg-5">
            <div class="brds-card p-4 h-100 d-flex flex-column justify-content-between">
              <div>
                <div class="d-flex align-items-center gap-3 mb-4">
                  <div class="d-inline-flex align-items-center justify-content-center rounded-3 text-white" style="width: 46px; height: 46px; background: linear-gradient(135deg, #0D3558, #17618B);">
                    <i class="bi bi-headset fs-5"></i>
                  </div>
                  <div>
                    <h5 class="fw-bold mb-0" style="color: #0D3558;">Helpdesk Information</h5>
                    <small class="text-muted">Official Support Channels (Placeholder)</small>
                  </div>
                </div>

                <div class="d-flex flex-column gap-3">
                  <div class="d-flex align-items-start gap-3 p-3 rounded-3" style="background: #F4F8FC; border: 1px solid #DFE8F0;">
                    <span class="d-inline-flex align-items-center justify-content-center rounded-circle bg-white shadow-sm flex-shrink-0" style="width: 36px; height: 36px; color: #17618B;">
                      <i class="bi bi-geo-alt-fill"></i>
                    </span>
                    <div>
                      <div class="fw-semibold small" style="color: #103858;">Office Address</div>
                      <div class="small text-muted">Rural Development Department, Patna, Bihar</div>
                    </div>
                  </div>

                  <div class="d-flex align-items-start gap-3 p-3 rounded-3" style="background: #F4F8FC; border: 1px solid #DFE8F0;">
                    <span class="d-inline-flex align-items-center justify-content-center rounded-circle bg-white shadow-sm flex-shrink-0" style="width: 36px; height: 36px; color: #F39A27;">
                      <i class="bi bi-envelope-fill"></i>
                    </span>
                    <div>
                      <div class="fw-semibold small" style="color: #103858;">Support Email</div>
                      <div class="small text-muted">support-brds&#64;example.gov.in (Placeholder)</div>
                    </div>
                  </div>

                  <div class="d-flex align-items-start gap-3 p-3 rounded-3" style="background: #F4F8FC; border: 1px solid #DFE8F0;">
                    <span class="d-inline-flex align-items-center justify-content-center rounded-circle bg-white shadow-sm flex-shrink-0" style="width: 36px; height: 36px; color: #15945B;">
                      <i class="bi bi-clock-fill"></i>
                    </span>
                    <div>
                      <div class="fw-semibold small" style="color: #103858;">Working Hours</div>
                      <div class="small text-muted">Mon – Sat, 10:00 AM – 6:00 PM</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="col-lg-7">
            <div class="brds-card p-4 h-100">
              <div class="d-flex align-items-center gap-3 mb-4">
                <div class="d-inline-flex align-items-center justify-content-center rounded-3 text-white" style="width: 46px; height: 46px; background: linear-gradient(135deg, #F39A27, #df8716);">
                  <i class="bi bi-chat-dots-fill fs-5"></i>
                </div>
                <div>
                  <h5 class="fw-bold mb-0" style="color: #0D3558;">Send a Support Request</h5>
                  <small class="text-muted">Submit your query for quick technical assistance</small>
                </div>
              </div>
              @if (submitted()) {
                <div class="alert alert-success d-flex align-items-center gap-2"><i class="bi bi-check-circle-fill"></i>Thank you! Your support request has been recorded (Demo).</div>
              }
              <form (ngSubmit)="onSubmit()">
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small fw-semibold">Full Name</label>
                    <div class="input-group">
                      <span class="input-group-text bg-light"><i class="bi bi-person-fill text-primary"></i></span>
                      <input type="text" class="form-control" [(ngModel)]="name" name="name" placeholder="Enter your name" required />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small fw-semibold">Officer ID / Email</label>
                    <div class="input-group">
                      <span class="input-group-text bg-light"><i class="bi bi-envelope-at-fill text-primary"></i></span>
                      <input type="text" class="form-control" [(ngModel)]="email" name="email" placeholder="Enter ID or email" required />
                    </div>
                  </div>
                  <div class="col-12">
                    <label class="form-label small fw-semibold">Message</label>
                    <textarea class="form-control" rows="4" [(ngModel)]="message" name="message" placeholder="Describe your issue or request..." required></textarea>
                  </div>
                  <div class="col-12">
                    <button type="submit" class="btn btn-brds-primary px-4">
                      <i class="bi bi-send-fill me-2"></i>Submit Request
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  `
})
export class ContactComponent {
  name = '';
  email = '';
  message = '';
  readonly submitted = signal(false);

  onSubmit(): void {
    if (this.name.trim() && this.email.trim() && this.message.trim()) {
      this.submitted.set(true);
    }
  }
}
