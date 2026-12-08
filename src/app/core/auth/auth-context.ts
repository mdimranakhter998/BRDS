import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Marks a request to a public endpoint: the interceptor neither attaches the
 * auth token nor logs the user out when the server answers 401 (e.g. a wrong
 * current password on ChangePassword).
 */
export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);

export const publicRequest = () => new HttpContext().set(PUBLIC_REQUEST, true);
