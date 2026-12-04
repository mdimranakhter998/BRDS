import { DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, Subscription, finalize } from 'rxjs';
import { ApiResponse } from '../../services/auth-service';

export class ListState<T> {

  readonly rows = signal<T[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  private subscription?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  load(source: Observable<ApiResponse<T[]>>): void {
    this.subscription?.unsubscribe();
    this.loading.set(true);
    this.error.set('');

    this.subscription = source
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: res => this.rows.set(Array.isArray(res.data) ? res.data : []),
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
