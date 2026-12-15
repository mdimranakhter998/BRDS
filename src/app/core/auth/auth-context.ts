import { HttpContext, HttpContextToken } from '@angular/common/http';

export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);

export const publicRequest = () => new HttpContext().set(PUBLIC_REQUEST, true);
