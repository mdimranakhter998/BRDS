import { Component, inject } from '@angular/core';
import { VbGRamGService } from '../../../../../../services/vb-g-ram-g.service';
import { VB_CONFIG } from '../../../../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-cta-section',
  standalone: true,
  templateUrl: './cta-section.component.html',
  styleUrl: './cta-section.component.css'
})
export class CtaSectionComponent {
  private svc = inject(VbGRamGService);

  openDashboard(): void {
    this.svc.navigate(VB_CONFIG.dashboardRoute);
  }
}
