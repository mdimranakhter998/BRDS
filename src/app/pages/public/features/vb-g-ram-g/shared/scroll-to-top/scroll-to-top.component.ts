import { Component, HostListener, signal } from '@angular/core';

@Component({
  selector: 'vb-scroll-to-top',
  standalone: true,
  template: `
    @if (visible()) {
      <button type="button" class="top" aria-label="Scroll to top" (click)="top()">
        <i class="bi bi-chevron-up" aria-hidden="true"></i>
      </button>
    }
  `,
  styles: [`
    .top {
      position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 1040;
      width: 48px; height: 48px; border: 0; border-radius: 50%;
      background: var(--vb-orange); color: #fff; font-size: 1.2rem;
      box-shadow: 0 6px 18px rgba(6,59,104,.3); cursor: pointer;
    }
    .top:hover { background: var(--vb-orange-deep); }
    .top:focus-visible { outline: 3px solid var(--vb-navy); outline-offset: 3px; }
  `]
})
export class ScrollToTopComponent {
  visible = signal(false);

  @HostListener('window:scroll')
  onScroll(): void {
    this.visible.set(window.scrollY > 500);
  }

  top(): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
}
