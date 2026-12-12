import { Component } from '@angular/core';
import { RevealDirective } from '../features/vb-g-ram-g/directives/reveal.directive';
import { SectionHeadingComponent } from '../features/vb-g-ram-g/shared/section-heading/section-heading.component';
import { VbStep } from '../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-workflow-section',
  standalone: true,
  imports: [RevealDirective, SectionHeadingComponent],
  templateUrl: './workflow-section.component.html',
  styleUrl: './workflow-section.component.css'
})
export class WorkflowSectionComponent {
  steps: VbStep[] = [
    { no: '01', icon: 'bi-calendar-check', title: 'Schedule Visit', description: 'Assigned officers receive inspection schedules and targets.' },
    { no: '02', icon: 'bi-geo-alt-fill', title: 'Visit Location', description: 'Field functionaries reach the designated location.' },
    { no: '03', icon: 'bi-clipboard-check', title: 'Verify & Submit', description: 'GPS, timestamp, check-in/check-out and supporting evidence are recorded.' },
    { no: '04', icon: 'bi-pc-display', title: 'Monitor & Analyze', description: 'Supervisory officers review performance through the web dashboard.' }
  ];
}
