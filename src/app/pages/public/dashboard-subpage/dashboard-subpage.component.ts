import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-dashboard-subpage',
  standalone: true,
  template: `
    <div class="brds-card p-4">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
        <span class="badge bg-primary-subtle text-primary mb-2">Administrative View</span>
          <h4 class="fw-bold mb-1" style="color: var(--brds-navy);">{{ title }}</h4>
          <p class="text-muted small mb-0">{{ description }}</p>
        </div>
        <span class="badge bg-light text-muted border">Demo Module</span>
      </div>
      <hr />
      <p class="small text-muted mb-0">
        Connect backend REST endpoints to load live records for this administrative view.
      </p>
    </div>
  `
})
export class DashboardSubpageComponent {
  private readonly route = inject(ActivatedRoute);

  readonly title = (this.route.snapshot.data['title'] as string) ?? 'Administrative Module';
  readonly description =
    (this.route.snapshot.data['description'] as string) ?? 'Role-based operational view.';
}
