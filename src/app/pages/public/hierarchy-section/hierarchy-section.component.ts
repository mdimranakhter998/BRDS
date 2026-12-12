import { Component } from '@angular/core';
import { RevealDirective } from '../features/vb-g-ram-g/directives/reveal.directive';
import { VbLevel } from '../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-hierarchy-section',
  standalone: true,
  imports: [RevealDirective],
  templateUrl: './hierarchy-section.component.html',
  styleUrl: './hierarchy-section.component.css'
})
export class HierarchySectionComponent {
  levels: VbLevel[] = [
    { icon: 'bi-people-fill', title: 'Gram Panchayat Level', description: 'Field Visit Execution & Verification', tone: 'green' },
    { icon: 'bi-building', title: 'Block Level', description: 'Block-Level Visit Monitoring', tone: 'teal' },
    { icon: 'bi-buildings-fill', title: 'District Level', description: 'District Performance & Supervision', tone: 'blue' },
    { icon: 'bi-bank2', title: 'State Level', description: 'Overall Monitoring & Analytics', tone: 'orange' }
  ];
}
