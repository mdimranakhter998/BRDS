import { Component, inject } from '@angular/core';
import { VbGRamGService } from '../../../../../../services/vb-g-ram-g.service';
import { VB_CONFIG } from '../../../../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-hero-section',
  standalone: true,
  templateUrl: './hero-section.component.html',
  styleUrl: './hero-section.component.css'
})
export class HeroSectionComponent {
  svc = inject(VbGRamGService);

  indicators = [
    { icon: 'bi-geo-alt-fill', line1: 'Geo-Tagged', line2: 'Verification' },
    { icon: 'bi-clock-history', line1: 'Real-Time', line2: 'Monitoring' },
    { icon: 'bi-bar-chart-fill', line1: 'Data-Driven', line2: 'Governance' }
  ];

  actions = [
    { icon: 'bi-geo-alt-fill', label: 'Check-in', sub: '(Geo-Tagged)', tone: 'green' },
    { icon: 'bi-camera-fill', label: 'Upload Photo', sub: '', tone: 'blue' },
    { icon: 'bi-file-earmark-text-fill', label: 'Add Remark', sub: '', tone: 'blue' },
    { icon: 'bi-check-circle-fill', label: 'Check-out', sub: '', tone: 'green' }
  ];

  login(): void {
    this.svc.navigate(VB_CONFIG.loginRoute);
  }

  explore(): void {
    this.svc.scrollTo('features');
  }
}
