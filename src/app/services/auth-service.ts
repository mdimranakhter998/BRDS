
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, map, switchMap, throwError } from 'rxjs';

import { environment } from '../../environments/environment';

import {
  aesDecrypt,
  aesEncrypt,
  generateSessionKey,
  rsaEncrypt
} from '../core/crypto/client-crypto';
import { publicRequest } from '../core/auth/auth-context';

/** User-facing text for an error from AuthService calls. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Unable to reach the server. Please check your connection.';
    }
    return err.error?.message || fallback;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

export interface ApiResponse<T = unknown> {
  statuscode: string;
  message: string;
  authToken: string | null;
  data: T | null;
}

export interface CaptchaChallenge {
  captchaId: string;
  imageBase64: string;
}

export interface UserPosting {
  Id: number;
  DeptId: number;
  Designation?: {
    Id: number;
    Name: string;
  };
  District?: {
    Id: number;
    Name: string;
    NameInHindi?: string;
  };
  Block?: {
    Id: number;
    Name: string | null;
    NameInHindi?: string | null;
  } | null;
  Panchayat?: {
    Id: number;
    Name: string | null;
  } | null;
  OfficeMobileNo?: string;
  OfficeEmail?: string;
}

export interface LoggedInUser {
  Id: number;
  UserId: string;
  DeptId: number | null;
  ProfileId: number | null;
  MobileNo: string | null;
  Email: string | null;
  IsMobileVerified?: string;
  IsEmailVerified?: string;
  StateId: number;
  DistrictId: number;
  BlockId: number;
  IsActive: string;
  Role?: {
    Id: number;
    Name: string;
  };
  Department?: {
    Id: number;
    Name?: string;
  } | null;
  State?: {
    Id: number;
    Name?: string;
  } | null;
  Profile?: {
    Name?: string | null;
    Gender?: string | null;
    DOB?: string | null;
    MobileNo?: string | null;
    AlternateMobileNo?: string | null;
    Email?: string | null;
    Photo?: string | null;
    Designation?: { Name?: string | null } | null;
    ProfileType?: { Name?: string | null } | null;
  } | null;
  Posting?: UserPosting[] | null;
}

interface AuthSession {
  sessionKey: string;
  clientKey: string;
  authToken: string;
  user: LoggedInUser;
  selectedPosting: UserPosting | null;
}

const STORAGE_KEY = 'brds.auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = environment.apiUrl;

  private session = signal<AuthSession | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  get authToken(): string | null {
    return this.session()?.authToken ?? null;
  }

  get clientKey(): string | null {
    return this.session()?.clientKey ?? null;
  }

  get deptId(): string {
    return String((this.user() as any)?.Department?.Id ?? '');
  }

  login(userId: string, password: string): Observable<LoggedInUser> {

    return this.http.get<ApiResponse<string>>(
      `${this.apiUrl}/User/GetPublicKey`
    ).pipe(
      switchMap(res => {

        if (!res.data || typeof res.data !== 'string') {
          throw new Error('Could not get the server public key.');
        }

        const sessionKey = generateSessionKey();
        const clientKey = rsaEncrypt(sessionKey, res.data);

        return this.http.post<ApiResponse<unknown>>(
          `${this.apiUrl}/User/LoginWithPassword`,
          {
            clientKey,
            userId: aesEncrypt(userId, sessionKey),
            password: aesEncrypt(password, sessionKey)
          }
        ).pipe(
          map(loginRes => {

            if (
              loginRes.statuscode !== '200' ||
              !loginRes.authToken ||
              loginRes.data === null ||
              loginRes.data === undefined
            ) {
              throw new Error(this.decryptMessage(loginRes.message, sessionKey) || 'Login failed.');
            }

            let decryptedData: unknown;

            if (typeof loginRes.data === 'string') {
              decryptedData = aesDecrypt(
                loginRes.data,
                sessionKey
              );
            } else {
              decryptedData = loginRes.data;
            }

            let userData: unknown = decryptedData;

            if (typeof userData === 'string') {
              try {
                userData = JSON.parse(userData);
              } catch {
                throw new Error('Invalid user data received from server.');
              }
            }

            if (
              !userData ||
              typeof userData !== 'object' ||
              Array.isArray(userData)
            ) {
              throw new Error('Invalid login user data.');
            }

            const user = userData as LoggedInUser;

            console.log('Decrypted User Data:', user);

            this.setSession({
              sessionKey,
              clientKey,
              authToken: loginRes.authToken,
              user,
              selectedPosting: null
            });

            return user;
          }),
          catchError(err => throwError(() => this.decryptError(err, sessionKey)))
        );
      })
    );
  }

  getCaptcha(): Observable<CaptchaChallenge> {
    return this.http.get<{
      status: boolean;
      captchaId?: string;
      imageBase64?: string;
      message?: string;
    }>(`${this.apiUrl}/Captcha`, { context: publicRequest() }).pipe(
      map(res => {
        if (!res.status || !res.captchaId || !res.imageBase64) {
          throw new Error(res.message || 'Could not load the captcha.');
        }
        return { captchaId: res.captchaId, imageBase64: res.imageBase64 };
      })
    );
  }

  verifyCaptcha(captchaId: string, captchaCode: string): Observable<string> {
    return this.securePost('/Captcha/Verify', { captchaId, captchaCode });
  }

  /** Sends an OTP to a registered mobile number (step 1 of forgot password). */
  sendOtp(mobile: string): Observable<string> {
    return this.securePost('/User/SendOtp', { mobile });
  }

  /** Resets the password with the OTP sent by sendOtp (step 2 of forgot password). */
  resetPassword(req: {
    mobile: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }): Observable<string> {
    return this.securePost('/User/ForgotPassword', req);
  }

  changePassword(req: {
    mobile: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Observable<string> {
    return this.securePost('/User/ChangePassword', req);
  }

  /**
   * POSTs to a public endpoint with a fresh key exchange, as login does: every
   * field is AES-encrypted with a new session key sent RSA-encrypted as clientKey.
   * Emits the server's (decrypted) message on success, errors with it otherwise.
   */
  private securePost(endpoint: string, fields: Record<string, string>): Observable<string> {

    return this.http.get<ApiResponse<string>>(
      `${this.apiUrl}/User/GetPublicKey`,
      { context: publicRequest() }
    ).pipe(
      switchMap(res => {

        if (!res.data || typeof res.data !== 'string') {
          throw new Error('Could not get the server public key.');
        }

        const sessionKey = generateSessionKey();
        const body: Record<string, string> = { clientKey: rsaEncrypt(sessionKey, res.data) };

        for (const [name, value] of Object.entries(fields)) {
          body[name] = aesEncrypt(value, sessionKey);
        }

        return this.http.post<ApiResponse>(
          `${this.apiUrl}${endpoint}`,
          body,
          { context: publicRequest() }
        ).pipe(
          map(r => {
            const message = this.decryptMessage(r.message, sessionKey);
            if (r.statuscode !== '200') {
              throw new Error(message || 'Request failed. Please try again.');
            }
            return message;
          }),
          catchError(err => throwError(() => this.decryptError(err, sessionKey)))
        );
      })
    );
  }

  decryptMessage(message: string, key = this.session()?.sessionKey): string {
    if (!message || !key) {
      return message;
    }

    try {
      return String(aesDecrypt(message, key));
    } catch {
      return message;
    }
  }

  decryptError(err: unknown, key?: string): unknown {
    if (!(err instanceof HttpErrorResponse) || typeof err.error?.message !== 'string') {
      return err;
    }

    return new HttpErrorResponse({
      error: { ...err.error, message: this.decryptMessage(err.error.message, key) },
      headers: err.headers,
      status: err.status,
      statusText: err.statusText,
      url: err.url ?? undefined
    });
  }

  encrypt(data: unknown): string {

    const session = this.session();

    if (!session) {
      throw new Error('Not logged in.');
    }

    const plainText = typeof data === 'string'
      ? data
      : JSON.stringify(data);

    if (plainText === undefined) {
      throw new Error('Invalid data for encryption.');
    }

    return aesEncrypt(plainText, session.sessionKey);
  }

  decryptText(data: string): string {

    const session = this.session();

    if (!session) {
      throw new Error('Not logged in.');
    }

    return aesDecrypt<string>(
      data,
      session.sessionKey
    );
  }

  decrypt<T = unknown>(data: unknown): T {

    const session = this.session();

    if (!session) {
      throw new Error('Not logged in.');
    }

    if (typeof data !== 'string') {
      return data as T;
    }

    return aesDecrypt<T>(
      data,
      session.sessionKey
    );
  }

  logout(): void {
    this.setSession(null);
    this.router.navigate(['/login']);
  }

  private setSession(session: AuthSession | null): void {

    this.session.set(session);

    if (session) {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(session)
      );
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }

  private restore(): AuthSession | null {

    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);

      return raw
        ? JSON.parse(raw) as AuthSession
        : null;

    } catch {
      return null;
    }
  }
  readonly selectedPosting = computed(
  () => this.session()?.selectedPosting ?? null
);

setSelectedPosting(posting: UserPosting): void {
  const currentSession = this.session();

  if (!currentSession) {
    return;
  }

  this.setSession({
    ...currentSession,
    selectedPosting: posting
  });
}
clearSelectedPosting(): void {
  const currentSession = this.session();

  if (!currentSession) {
    return;
  }

  this.setSession({
    ...currentSession,
    selectedPosting: null
  });
}
}
