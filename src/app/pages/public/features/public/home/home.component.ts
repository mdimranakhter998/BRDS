import { Component, HostListener, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccessibilityWidgetComponent } from '../../../accessibility-widget/accessibility-widget.component';
import { BrdsMonitoringComponent } from './brds-monitoring/brds-monitoring.component';
import { VisitMonitoringWorkflowComponent } from './visit-monitoring-workflow/visit-monitoring-workflow.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, AccessibilityWidgetComponent, BrdsMonitoringComponent, VisitMonitoringWorkflowComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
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

  readonly hierarchy = [
    { title: 'Gram Panchayat Level', desc: 'Field Visit Execution & Verification', icon: 'bi-people-fill', step: 1 },
    { title: 'Block Level', desc: 'Block-Level Visit Monitoring', icon: 'bi-bank', step: 2 },
    { title: 'District Level', desc: 'District Performance & Supervision', icon: 'bi-building-fill', step: 3 },
    { title: 'State Level', desc: 'Overall Monitoring & Analytics', icon: 'bi-award-fill', step: 4 }
  ];

  readonly workflow = [
    { step: '01', title: 'Schedule Visit', desc: 'Assigned officers receive inspection schedules and targets.', icon: 'bi-calendar-check' },
    { step: '02', title: 'Visit Location', desc: 'Field functionaries reach the designated location.', icon: 'bi-geo-alt' },
    { step: '03', title: 'Verify & Submit', desc: 'GPS, timestamp, check-in/check-out and supporting evidence are recorded.', icon: 'bi-clipboard2-check' },
    { step: '04', title: 'Monitor & Analyze', desc: 'Supervisory officers review performance through the web dashboard.', icon: 'bi-display' }
  ];

  readonly analyticsChecklist = [
    'Visit completion reports',
    'Target vs. achievement analysis',
    'Officer-wise performance',
    'Block-wise & district-wise summaries',
    'Exception and red-flag reports',
    'Exportable MIS reports (PDF / Excel)'
  ];

  readonly chartBars = [42, 58, 48, 72, 65, 84, 78, 92];
  readonly showScrollTop = signal(false);
  readonly activePhoneStep = signal<number>(2);

  selectPhoneStep(index: number): void {
    this.activePhoneStep.set(index);
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.showScrollTop.set(window.scrollY > 320);
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
