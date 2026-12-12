import { Directive, ElementRef, OnDestroy, OnInit, Renderer2, inject, input } from '@angular/core';

/** Scroll-triggered fade/slide-in. Disabled under prefers-reduced-motion. */
@Directive({ selector: '[vbReveal]', standalone: true })
export class RevealDirective implements OnInit, OnDestroy {
  readonly delay = input(0, { alias: 'vbRevealDelay' });

  private el = inject(ElementRef<HTMLElement>);
  private r = inject(Renderer2);
  private observer?: IntersectionObserver;

  ngOnInit(): void {
    const node = this.el.nativeElement as HTMLElement;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    this.r.setStyle(node, 'opacity', '0');
    this.r.setStyle(node, 'transform', 'translateY(24px)');
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.r.setStyle(node, 'transition', `opacity .6s ease ${this.delay()}ms, transform .6s ease ${this.delay()}ms`);
          this.r.setStyle(node, 'opacity', '1');
          this.r.setStyle(node, 'transform', 'none');
          this.observer?.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    this.observer.observe(node);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
