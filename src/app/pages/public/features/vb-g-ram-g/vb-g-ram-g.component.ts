import { Component, OnDestroy, ViewEncapsulation, inject } from '@angular/core';
import { VbGRamGService } from '../../../../services/vb-g-ram-g.service';
import { VbHeaderComponent } from './components/vb-header/vb-header.component';
import { HeroSectionComponent } from './components/hero-section/hero-section.component';
import { AboutSectionComponent } from './components/about-section/about-section.component';
import { KeyFeaturesComponent } from './components/key-features/key-features.component';
import { HierarchySectionComponent } from './components/hierarchy-section/hierarchy-section.component';
import { WorkflowSectionComponent } from './components/workflow-section/workflow-section.component';
import { AnalyticsSectionComponent } from './components/analytics-section/analytics-section.component';
import { CtaSectionComponent } from './components/cta-section/cta-section.component';
import { VbFooterComponent } from './components/vb-footer/vb-footer.component';
import { ScrollToTopComponent } from './shared/scroll-to-top/scroll-to-top.component';

@Component({
  selector: 'app-vb-g-ram-g',
  standalone: true,
  imports: [
    VbHeaderComponent, HeroSectionComponent, AboutSectionComponent, KeyFeaturesComponent,
    HierarchySectionComponent, WorkflowSectionComponent, AnalyticsSectionComponent,
    CtaSectionComponent, VbFooterComponent, ScrollToTopComponent
  ],
  templateUrl: './vb-g-ram-g.component.html',
  styleUrl: './vb-g-ram-g.component.css',
  encapsulation: ViewEncapsulation.None
})
export class VbGRamGComponent implements OnDestroy {
  private svc = inject(VbGRamGService);

  ngOnDestroy(): void {
    this.svc.resetFont();
  }
}
