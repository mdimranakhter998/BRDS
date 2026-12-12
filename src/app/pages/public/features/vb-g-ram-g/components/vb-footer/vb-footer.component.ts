import { Component, inject } from '@angular/core';
import { VbGRamGService } from '../../../../../../services/vb-g-ram-g.service';
import { VB_CONFIG } from '../../../../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-footer',
  standalone: true,
  templateUrl: './vb-footer.component.html',
  styleUrl: './vb-footer.component.css'
})
export class VbFooterComponent {
  svc = inject(VbGRamGService);
  lastUpdated = VB_CONFIG.lastUpdated;
  social = VB_CONFIG.socialLinks;
  info = VB_CONFIG.footerLinks.information;
  quick = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'features', label: 'Features' },
    { id: 'reports', label: 'Reports' },
    { id: 'contact', label: 'Contact' }
  ];

  go(id: string, ev: Event): void {
    ev.preventDefault();
    this.svc.scrollTo(id);
  }
}
