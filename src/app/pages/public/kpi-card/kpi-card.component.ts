import { Component, Input } from '@angular/core';
export interface KpiCardData {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  trendUp?: boolean;
  icon: string;
  accentColor?: 'blue' | 'green' | 'saffron' | 'teal' | 'danger';
}

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  template: `
    <div class="brds-card p-3 h-100 kpi-card">
      <div class="d-flex justify-content-between align-items-start">
        <div>
          <div class="text-muted small fw-medium mb-1">{{ data.title }}</div>
          <div class="h3 fw-bold mb-1" style="color: var(--brds-navy);">{{ data.value }}</div>
          @if (data.subtitle) {
            <div class="small text-muted">{{ data.subtitle }}</div>
          }
          @if (data.trend) {
            <div class="small mt-1" [class.text-success]="data.trendUp" [class.text-danger]="data.trendUp === false">
              <i class="bi" [class.bi-arrow-up-right]="data.trendUp" [class.bi-arrow-down-right]="data.trendUp === false"></i>
              {{ data.trend }}
            </div>
          }
        </div>
        <div class="kpi-icon rounded-3 d-flex align-items-center justify-content-center" [attr.data-accent]="data.accentColor ?? 'blue'">
          <i class="bi {{ data.icon }}"></i>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .kpi-icon {
      width: 44px;
      height: 44px;
      font-size: 1.25rem;
      background-color: var(--brds-ice);
      color: var(--brds-blue);
    }
    .kpi-icon[data-accent='green'] { background-color: #e6f5ee; color: var(--brds-green); }
    .kpi-icon[data-accent='saffron'] { background-color: #fef3e2; color: var(--brds-saffron); }
    .kpi-icon[data-accent='teal'] { background-color: #e5f4f6; color: var(--brds-teal); }
    .kpi-icon[data-accent='danger'] { background-color: #fde8e8; color: #dc3545; }
  `]
})
export class KpiCardComponent {
  @Input({ required: true }) data!: KpiCardData;
}
