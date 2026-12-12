import { Component } from '@angular/core';
import { RevealDirective } from '../features/vb-g-ram-g/directives/reveal.directive';
import { SectionHeadingComponent } from '../features/vb-g-ram-g/shared/section-heading/section-heading.component';
import { VbFeature } from '../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-key-features',
  standalone: true,
  imports: [RevealDirective, SectionHeadingComponent],
  templateUrl: './key-features.component.html',
  styleUrl: './key-features.component.css'
})
export class KeyFeaturesComponent {
  features: VbFeature[] = [
    { icon: 'bi-geo-alt-fill', title: 'Geo-Tagged Visits', description: 'Location-based verification with GPS coordinates.', tone: 'orange' },
    { icon: 'bi-clock-history', title: 'Time-Stamped Tracking', description: 'Digital check-in and check-out with timestamps.', tone: 'blue' },
    { icon: 'bi-camera-fill', title: 'Photo Documentation', description: 'Upload on-site photos and supporting documents.', tone: 'teal' },
    { icon: 'bi-calendar3', title: 'Visit Scheduling', description: 'Plan inspections, assign targets and track achievements.', tone: 'blue' },
    { icon: 'bi-bell-fill', title: 'Automated Alerts', description: 'Reminders for pending and overdue visits.', tone: 'orange' },
    { icon: 'bi-bar-chart-fill', title: 'MIS & Analytics', description: 'Consolidated reports, dashboards and exportable summaries.', tone: 'green' }
  ];
}
