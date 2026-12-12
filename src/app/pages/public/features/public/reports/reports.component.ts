import { Component } from '@angular/core';
import { PageBannerComponent } from '../../../page-banner/page-banner.component';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [PageBannerComponent],
  template: `
    <app-page-banner
      badge="MIS & Summaries"
      title="Public Reports (Demo Data)"
      subtitle="Consolidated visit completion, target vs achievement, and administrative summaries."
      image="assets/images/hero-officer.jpg"
    />
    <section class="py-5">
      <div class="container">
        <div class="brds-card p-4">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h5 class="fw-bold mb-0" style="color: var(--brds-navy);">Sample District-Wise Summary</h5>
            <span class="badge bg-warning-subtle text-dark">Demo Data</span>
          </div>
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>District</th>
                  <th>Assigned Visits</th>
                  <th>Completed</th>
                  <th>Pending</th>
                  <th>Achievement</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Patna (Demo)</td><td>1,240</td><td>1,110</td><td>130</td><td><span class="badge bg-success">89.5%</span></td></tr>
                <tr><td>Gaya (Demo)</td><td>980</td><td>820</td><td>160</td><td><span class="badge bg-primary">83.7%</span></td></tr>
                <tr><td>Muzaffarpur (Demo)</td><td>1,120</td><td>910</td><td>210</td><td><span class="badge bg-info text-dark">81.2%</span></td></tr>
                <tr><td>Bhagalpur (Demo)</td><td>860</td><td>640</td><td>220</td><td><span class="badge bg-warning text-dark">74.4%</span></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `
})
export class ReportsComponent {}
