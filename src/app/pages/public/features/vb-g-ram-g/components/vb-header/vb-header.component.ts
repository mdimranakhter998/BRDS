import { Component, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { VbGRamGService } from '../../../../../../services/vb-g-ram-g.service';
import { VB_CONFIG, VB_NAV } from '../../../../../../models/vb-g-ram-g.model';

@Component({
  selector: 'vb-header',
  standalone: true,
  templateUrl: './vb-header.component.html',
  styleUrl: './vb-header.component.css'
})
export class VbHeaderComponent implements OnInit, OnDestroy {
  svc = inject(VbGRamGService);
  nav = VB_NAV;
  menuOpen = signal(false);
  active = signal('home');
  private observer?: IntersectionObserver;

  ngOnInit(): void {
    if (typeof IntersectionObserver === 'undefined') return;
    const visible = new Map<string, number>();
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        let best = '';
        let max = 0;
        visible.forEach((v, k) => { if (v > max) { max = v; best = k; } });
        if (best) this.active.set(best);
      },
      { rootMargin: '-80px 0px -40% 0px', threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] }
    );
    for (const n of this.nav) {
      const el = document.getElementById(n.id);
      if (el) this.observer.observe(el);
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  go(id: string, ev: Event): void {
    ev.preventDefault();
    this.menuOpen.set(false);
    this.active.set(id);
    this.svc.scrollTo(id);
  }

  login(): void {
    this.menuOpen.set(false);
    this.svc.navigate(VB_CONFIG.loginRoute);
  }

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
