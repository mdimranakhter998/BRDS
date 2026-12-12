import { Component } from '@angular/core';
import { RevealDirective } from '../features/vb-g-ram-g/directives/reveal.directive';
import { SectionHeadingComponent } from '../features/vb-g-ram-g/shared/section-heading/section-heading.component';

@Component({
  selector: 'vb-about-section',
  standalone: true,
  imports: [RevealDirective, SectionHeadingComponent],
  templateUrl: './about-section.component.html',
  styleUrl: './about-section.component.css'
})
export class AboutSectionComponent {
  benefits = [
    { icon: 'bi-shield-check', line1: 'Greater', line2: 'Accountability', tone: 'green' },
    { icon: 'bi-eye', line1: 'Higher', line2: 'Transparency', tone: 'blue' },
    { icon: 'bi-layers-fill', line1: 'Reliable', line2: 'Data Integrity', tone: 'blue' },
    { icon: 'bi-gear-fill', line1: 'Reduced', line2: 'Operational Irregularities', tone: 'green' }
  ];
}
