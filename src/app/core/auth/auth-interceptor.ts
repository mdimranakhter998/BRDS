import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth-service';
import { PUBLIC_REQUEST } from './auth-context';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.authToken;

  if (!token || !req.url.startsWith(environment.apiUrl) || req.context.get(PUBLIC_REQUEST)) {
    return next(req);
  }

  return next(req.clone({ setHeaders: { authToken: token } })).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        auth.logout();
      }
      return throwError(() => err);
    })
  );
};
