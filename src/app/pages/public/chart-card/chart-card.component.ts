import { Component, Input } from '@angular/core';
export interface ChartBarItem {
  label: string;
  value: number;
  color?: string;
}

@Component({
  selector: 'app-chart-card',
  standalone: true,
  template: `
    <div class="brds-card p-4 h-100">
      <div class="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h6 class="fw-bold mb-0" style="color: var(--brds-navy);">{{ title }}</h6>
          @if (subtitle) {
            <small class="text-muted">{{ subtitle }}</small>
          }
        </div>
        <span class="badge bg-light text-muted border">Demo Data</span>
      </div>

      @if (items.length === 0) {
        <div class="text-center py-4 text-muted small">No chart data available.</div>
      } @else {
        <div class="d-flex flex-column gap-3">
          @for (item of items; track item.label) {
            <div>
              <div class="d-flex justify-content-between small mb-1">
                <span class="fw-medium">{{ item.label }}</span>
                <span class="fw-semibold" style="color: var(--brds-navy);">{{ item.value }}%</span>
              </div>
              <div class="progress" style="height: 10px; background-color: var(--brds-ice);">
                <div
                  class="progress-bar"
                  role="progressbar"
                  [style.width.%]="item.value"
                  [style.background-color]="item.color ?? 'var(--brds-blue)'"
                  [attr.aria-valuenow]="item.value"
                  aria-valuemin="0"
                  aria-valuemax="100"
                ></div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class ChartCardComponent {
  @Input({ required: true }) title = '';
  @Input() subtitle = '';
  @Input() items: ChartBarItem[] = [];
}
