import { DestroyRef, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription, finalize } from 'rxjs';
import { ApiResponse } from '../../services/auth-service';

export class ListState<T> {

  readonly rows = signal<T[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  /** Exactly one option: a dropdown fed by this list can pick it and lock itself. */
  readonly isSingle = computed(() => this.rows().length === 1);

  private subscription?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  /**
   * Loads the rows. `onSingle` runs when exactly one row comes back, so a dropdown
   * can select that only option itself instead of making the user pick it.
   */
  load(source: Observable<ApiResponse<T[]>>, onSingle?: (only: T) => void): void {
    this.subscription?.unsubscribe();
    this.loading.set(true);
    this.error.set('');

    this.subscription = source
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: res => {
          const rows = Array.isArray(res.data) ? res.data : [];
          this.rows.set(rows);

          if (rows.length === 1) {
            onSingle?.(rows[0]);
          }
        },
        error: (err: unknown) => {
          this.rows.set([]);
          if (!(err instanceof HttpErrorResponse && err.status === 404)) {
            this.error.set(errorMessage(err));
          }
        }
      });
  }

  clear(): void {
    this.subscription?.unsubscribe();
    this.rows.set([]);
    this.error.set('');
    this.loading.set(false);
  }
}

function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Unable to reach the server. Please check your connection.';
    }
    return err.error?.message || 'Could not load the list. Please try again.';
  }
  return err instanceof Error ? err.message : 'Could not load the list. Please try again.';
}
