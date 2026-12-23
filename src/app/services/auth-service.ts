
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

export interface UserPermission {
  PermissionId: number;
  PermissionCode: string;
  PermissionName: string;
}

export interface UserRolePermission {
  RoleId: number;
  RoleName: string;
  Permissions: UserPermission[];
}

export interface NamedReference {
  Id?: number | string;
  Name?: string;
  NameInHindi?: string;
}

export interface UserPosting {
  Id: number | string;
  UserPostingId?: number;
  DeptId?: number | string;
  DistrictCode?: number | string | null;
  Designation?: NamedReference | string | null;
  District?: NamedReference | null;
  Block?: NamedReference | null;
  Panchayat?: NamedReference | null;
  OfficeMobileNo?: string | null;
  OfficeEmail?: string | null;
  officeMobileNo?: string | null;
  officeEmail?: string | null;
  DistrictName?: string;
  DistrictNameInHindi?: string;
  BlockName?: string;
  BlockNameInHindi?: string;
}

export interface UserProfile {
  Name?: string;
  Gender?: string;
  DOB?: string | null;
  MobileNo?: string;
  AlternateMobileNo?: string | null;
  Email?: string | null;
  Photo?: string;
  Designation?: NamedReference | null;
  ProfileType?: NamedReference | null;
  AadharNo?: string | null;
  
}

export interface LoggedInUser {
  Id?: number | string;
  UserId: number | string;
  LoginUserName?: string;
  UserName?: string;
  Username?: string;
  Name?: string;
  Gender?: string;
  DeptId?: number | string;
  MobileNo?: string;
  Email?: string | null;
  AadhaarNo?: string | null;
  IsActive?: string;
  DOB?: string | null;
  AlternateMobileNo?: string | null;
  IsPermanent?: string;
  IsMobileVerified?: string;
  IsEmailVerified?: string;
  IsPasswordChanged?: string;
  RolesPermissions?: UserRolePermission[];
  Role?: NamedReference | null;
  Department?: NamedReference | null;
  Departments?: NamedReference[];
  State?: NamedReference | null;
  District?: NamedReference | null;
  Block?: NamedReference | null;
  Profile?: UserProfile | null;
  Posting?: UserPosting[];
  UserPosting?: UserPosting[];
}

export interface LoginResponse {
  Users?: LoggedInUser[];
}

interface AuthSession {
  sessionKey: string;
  clientKey: string;
  authToken: string;
  user: LoggedInUser;
  selectedPosting: UserPosting | null;
  /** Role chosen as the working role; the backend scopes the token to it. */
  selectedRoleId?: number | null;
}

const STORAGE_KEY = 'brds.auth';

export function apiErrorMessage(
  err: unknown,
  fallback: string
): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Unable to reach the server. Please check your connection.';
    }
    return err.error?.message || fallback;
  }

  return err instanceof Error && err.message
    ? err.message
    : fallback;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = environment.apiUrl;
  constructor() {
  this.registerLogoutSync();
}

  private session = signal<AuthSession | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly selectedPosting = computed(() => this.session()?.selectedPosting ?? null);

  /** The posting the user works under: the one picked on the posting screen, else their first posting. */
  readonly currentPosting = computed(
    () => this.selectedPosting() ?? this.user()?.Posting?.[0] ?? null
  );

  readonly roles = computed(() => this.user()?.RolesPermissions ?? []);

  /**
   * The role the user is working as: the one picked on the selection screen,
   * else their only role. Null while a user with several roles has not picked one.
   */
  readonly activeRole = computed<UserRolePermission | null>(() => {
    const roles = this.roles();
    const selectedRoleId = this.session()?.selectedRoleId;

    if (selectedRoleId != null) {
      return roles.find(role => role.RoleId === selectedRoleId) ?? null;
    }

    return roles.length === 1 ? roles[0] : null;
  });

  /** Permission codes of the active role only: the backend enforces the same scope. */
  readonly activePermissions = computed(() => new Set(
    (this.activeRole()?.Permissions ?? []).map(permission =>
      String(permission.PermissionCode ?? '').trim().toUpperCase()
    )
  ));

  /** True when the user has several roles or postings and has not chosen which to work under. */
  readonly needsWorkingContext = computed(() => {
    const session = this.session();

    if (!session) {
      return false;
    }

    const roleCount = this.roles().length;
    const postingCount = this.user()?.Posting?.length ?? 0;

    if (roleCount <= 1 && postingCount <= 1) {
      return false;
    }

    // No role assigned: nothing to pick on the role side; only the posting matters.
    if (roleCount === 0) {
      return !session.selectedPosting;
    }

    return !this.activeRole() || (postingCount > 0 && !session.selectedPosting);
  });

  hasPermission(...codes: string[]): boolean {
    const grantedPermissions = this.activePermissions();

    return codes.some(code =>
      grantedPermissions.has(String(code ?? '').trim().toUpperCase())
    );
  }

  /**
   * Tells the backend which role and posting the user works under. The backend
   * answers with a new auth token scoped to that context; the old token stops working.
   */
  selectWorkingContext(roleId: number, posting: UserPosting): Observable<void> {
    const session = this.session();

    if (!session) {
      return throwError(() => new Error('Not logged in.'));
    }

    const userPostingId = posting.UserPostingId ?? posting.Id;
    const endpoint = session.selectedRoleId != null
      ? '/UserSession/SwitchRolePosting'
      : '/UserSession/SelectWorkingContext';

    return this.http.post<ApiResponse<unknown>>(
      `${this.apiUrl}${endpoint}`,
      {
        clientKey: session.clientKey,
        roleId: this.encrypt(String(roleId)),
        userPostingId: this.encrypt(String(userPostingId))
      },
      { headers: { ClientKey: session.clientKey } }
    ).pipe(
      map(res => {
        let data: unknown = res.data;

        if (typeof data === 'string' && data) {
          data = this.decrypt(data);
        }

        if (typeof data === 'string') {
          try {
            data = JSON.parse(data);
          } catch {
            // not JSON: handled below
          }
        }

        const authToken = data && typeof data === 'object' && 'authToken' in data
          ? (data as { authToken?: unknown }).authToken
          : res.authToken;

        if (typeof authToken !== 'string' || !authToken) {
          throw new Error(
            this.decryptMessage(res.message) || 'Could not select the working role and posting.'
          );
        }

        const role = session.user.RolesPermissions?.find(r => r.RoleId === roleId);
        const current = this.session() ?? session;

        this.setSession({
          ...current,
          authToken,
          selectedRoleId: roleId,
          selectedPosting: posting,
          user: {
            ...current.user,
            Role: role ? { Id: role.RoleId, Name: role.RoleName } : current.user.Role
          }
        });
      }),
      catchError(err => throwError(() => this.decryptError(err)))
    );
  }

  get authToken(): string | null {
    return this.session()?.authToken ?? null;
  }

  get clientKey(): string | null {
    return this.session()?.clientKey ?? null;
  }

  get deptId(): string {
    const user = this.user();
    const departmentId =
      user?.Department?.Id ??
      user?.DeptId ??
      this.selectedPosting()?.DeptId ??
      user?.Posting?.find(posting => posting.DeptId != null)?.DeptId ??
      user?.UserPosting?.find(posting => posting.DeptId != null)?.DeptId;

    return departmentId == null ? '' : String(departmentId);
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
              throw new Error(
                this.decryptMessage(loginRes.message, sessionKey) || 'Login failed.'
              );
            }

            let decryptedData: unknown;

            if (typeof loginRes.data === 'string') {
              decryptedData = aesDecrypt(loginRes.data, sessionKey);
              console.log(decryptedData)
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
              throw new Error('Invalid login response.');
            }

            const response = userData as LoginResponse;
            const userCandidate: unknown = Array.isArray(response.Users)
              ? response.Users[0]
              : userData;

            if (
              !userCandidate ||
              typeof userCandidate !== 'object' ||
              Array.isArray(userCandidate) ||
              !('UserId' in userCandidate) ||
              (typeof userCandidate.UserId !== 'string' &&
                typeof userCandidate.UserId !== 'number')
            ) {
              throw new Error('No valid user details received from server.');
            }

            const user = {
              ...(userCandidate as LoggedInUser & { Password?: string })
            };
            delete user.Password;
            user.LoginUserName = userId.trim();
            const postings = Array.isArray(user.Posting) && user.Posting.length > 0
              ? user.Posting
              : Array.isArray(user.UserPosting)
                ? user.UserPosting
                : [];

            user.Id ??= user.UserId;

            const departmentFromList = user.Departments?.find(
              department =>
                String(department.Id ?? '') === String(user.DeptId ?? '')
            ) ?? user.Departments?.[0];

            user.Department = {
              ...(departmentFromList ?? {}),
              ...(user.Department ?? {}),
              Id: user.Department?.Id ??
                departmentFromList?.Id ??
                user.DeptId,
              Name: user.Department?.Name ??
                departmentFromList?.Name
            };

            user.Posting = postings.map((posting, index) => ({
              ...posting,
              Id: posting.Id ?? posting.UserPostingId ?? index + 1,
              UserPostingId: posting.UserPostingId ?? Number(posting.Id),
              DeptId: posting.DeptId ?? user.DeptId,
              OfficeMobileNo: (posting.OfficeMobileNo ?? posting.officeMobileNo ?? '').trim() || null,
              OfficeEmail: (posting.OfficeEmail ?? posting.officeEmail ?? '').trim() || null,
              Designation: typeof posting.Designation === 'string'
                ? { Name: posting.Designation }
                : posting.Designation ?? null,
              District: posting.District ?? (
                posting.DistrictName
                  ? {
                      Name: posting.DistrictName,
                      NameInHindi: posting.DistrictNameInHindi
                    }
                  : null
              ),
              Block: posting.Block ?? (
                posting.BlockName
                  ? {
                      Name: posting.BlockName,
                      NameInHindi: posting.BlockNameInHindi
                    }
                  : null
              )
            }));
            user.UserPosting = user.Posting;

            if (!user.Role && user.RolesPermissions?.[0]) {
              user.Role = { Name: user.RolesPermissions[0].RoleName };
            }

          user.Profile = {
            ...(user.Profile ?? {}),

            Name: user.Profile?.Name ?? user.Name,

            Gender: user.Profile?.Gender ?? user.Gender,

            DOB: user.Profile?.DOB ?? user.DOB,

            MobileNo: user.Profile?.MobileNo ?? user.MobileNo,

            AlternateMobileNo:
              user.Profile?.AlternateMobileNo ?? user.AlternateMobileNo,

            Email: user.Profile?.Email ?? user.Email,
            AadharNo: user.Profile?.AadharNo ?? user.AadhaarNo
          };
         

            this.setSession({
              sessionKey,
              clientKey,
              authToken: loginRes.authToken,
              user,
              selectedPosting: null
            });

            return user;
          }),
          catchError(err =>
            throwError(() => this.decryptError(err, sessionKey))
          )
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
    }>(
      `${this.apiUrl}/Captcha`,
      { context: publicRequest() }
    ).pipe(
      map(res => {
        if (!res.status || !res.captchaId || !res.imageBase64) {
          throw new Error(res.message || 'Could not load the captcha.');
        }

        return {
          captchaId: res.captchaId,
          imageBase64: res.imageBase64
        };
      })
    );
  }

  verifyCaptcha(captchaId: string, captchaCode: string): Observable<string> {
    return this.securePost('/Captcha/Verify', { captchaId, captchaCode });
  }

  sendOtp(mobile: string): Observable<string> {
    return this.securePost('/User/SendOtp', { mobile });
  }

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

  private securePost(
    endpoint: string,
    fields: Record<string, string>
  ): Observable<string> {

    return this.http.get<ApiResponse<string>>(
      `${this.apiUrl}/User/GetPublicKey`,
      { context: publicRequest() }
    ).pipe(
      switchMap(res => {

        if (!res.data || typeof res.data !== 'string') {
          throw new Error('Could not get the server public key.');
        }

        const sessionKey = generateSessionKey();

        const body: Record<string, string> = {
          clientKey: rsaEncrypt(sessionKey, res.data)
        };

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
          catchError(err =>
            throwError(() => this.decryptError(err, sessionKey))
          )
        );
      })
    );
  }

  decryptMessage(
    message: string,
    key = this.session()?.sessionKey
  ): string {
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
    if (
      !(err instanceof HttpErrorResponse) ||
      typeof err.error?.message !== 'string'
    ) {
      return err;
    }

    return new HttpErrorResponse({
      error: {
        ...err.error,
        message: this.decryptMessage(err.error.message, key)
      },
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

    return aesDecrypt<string>(data, session.sessionKey);
  }

  decrypt<T = unknown>(data: unknown): T {
    const session = this.session();

    if (!session) {
      throw new Error('Not logged in.');
    }

    if (typeof data !== 'string') {
      return data as T;
    }

    return aesDecrypt<T>(data, session.sessionKey);
  }

  logout(): void {
    this.setSession(null);
    void this.router.navigate(['/login']);
  }

  private setSession(session: AuthSession | null): void {
  this.session.set(session);

  if (session) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(session)
    );
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

  private restore(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    return raw
      ? JSON.parse(raw) as AuthSession
      : null;
  } catch {
    return null;
  }
}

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
      selectedPosting: null,
      selectedRoleId: null
    });
  }
 private registerLogoutSync(): void {

  window.addEventListener('storage', (event: StorageEvent) => {

    if (
      event.key === STORAGE_KEY &&
      event.newValue === null
    ) {

      // Clear current tab session
      this.session.set(null);

      // Redirect to login
      void this.router.navigate(['/login']);
    }

  });

}
}
