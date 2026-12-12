import { Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { inject } from '@angular/core';
import { VB_TRANSLATIONS } from '../models/vb-g-ram-g.model';

export type VbLang = 'en' | 'hi';

@Injectable({ providedIn: 'root' })
export class VbGRamGService {
  private router = inject(Router);

  readonly lang = signal<VbLang>('en');
  readonly fontPercent = signal(100);

  t(key: string): string {
    return VB_TRANSLATIONS[this.lang()][key] ?? VB_TRANSLATIONS.en[key] ?? key;
  }

  setLang(lang: VbLang): void {
    this.lang.set(lang);
  }

  /** delta: -1, 0 (reset) or +1 */
  changeFont(delta: number): void {
    const next = delta === 0 ? 100 : Math.min(125, Math.max(85, this.fontPercent() + delta * 10));
    this.fontPercent.set(next);
    document.documentElement.style.fontSize = next === 100 ? '' : `${next}%`;
  }

  resetFont(): void {
    this.fontPercent.set(100);
    document.documentElement.style.fontSize = '';
  }

  scrollTo(id: string): void {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  navigate(route: string): void {
    this.router.navigateByUrl(route);
  }
}
