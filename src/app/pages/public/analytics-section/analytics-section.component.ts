import { Component, ElementRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RevealDirective } from '../features/vb-g-ram-g/directives/reveal.directive';

@Component({
  selector: 'vb-analytics-section',
  standalone: true,
  imports: [RevealDirective],
  templateUrl: './analytics-section.component.html',
  styleUrl: './analytics-section.component.css'
})
export class AnalyticsSectionComponent implements OnInit, OnDestroy {
  private host = inject(ElementRef<HTMLElement>);
  private observer?: IntersectionObserver;
  private raf = 0;

  // Reference/demo values only - not live statistics.
  readonly target = 15000;
  readonly completed = 12840;
  readonly achievement = 85.6;

  shownTarget = signal(0);
  shownCompleted = signal(0);
  shownAchievement = signal(0);

  checklist = [
    'Visit completion reports',
    'Target vs. achievement analysis',
    'Officer-wise performance',
    'Block-wise & district-wise summaries',
    'Exception and red-flag reports',
    'Exportable MIS reports (PDF / Excel)'
  ];

  bars = [35, 48, 40, 62, 55, 78, 70, 92];

  ngOnInit(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      this.setFinal();
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.observer?.disconnect();
          this.animate();
        }
      },
      { threshold: 0.3 }
    );
    this.observer.observe(this.host.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    cancelAnimationFrame(this.raf);
  }

  private setFinal(): void {
    this.shownTarget.set(this.target);
    this.shownCompleted.set(this.completed);
    this.shownAchievement.set(this.achievement);
  }

  private animate(): void {
    const start = performance.now();
    const dur = 1400;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      this.shownTarget.set(Math.round(this.target * e));
      this.shownCompleted.set(Math.round(this.completed * e));
      this.shownAchievement.set(Math.round(this.achievement * e * 10) / 10);
      if (p < 1) this.raf = requestAnimationFrame(step);
      else this.setFinal();
    };
    this.raf = requestAnimationFrame(step);
  }
}
