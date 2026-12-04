
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService, ApiResponse } from './auth-service';

@Injectable({
  providedIn: 'root'
})
export class MasterService {

  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private apiUrl = environment.apiUrl;

  private getClientKey(): string {
    const clientKey = this.auth.clientKey;

    if (!clientKey) {
      throw new Error('Client key not found. Please login again.');
    }

    return clientKey;
  }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      ClientKey: this.getClientKey()
    });
  }

  private encryptPayload(
    payload: Record<string, any> = {}
  ): Record<string, any> {

    const encryptedPayload: Record<string, any> = {
      clientKey: this.getClientKey()
    };

    Object.keys(payload).forEach(key => {
      const value = payload[key];

      encryptedPayload[key] =
        value !== null && value !== undefined
          ? this.auth.encrypt(value)
          : value;
    });

    return encryptedPayload;
  }

  private decryptResponse<T>(
    response: ApiResponse
  ): ApiResponse<T> {

    if (
      response.data === null ||
      response.data === undefined ||
      response.data === ''
    ) {
      return {
        ...response,
        data: null
      };
    }

    return {
      ...response,
      data: this.auth.decrypt<T>(response.data as string)
    };
  }

  private get<T>(
    endpoint: string
  ): Observable<ApiResponse<T>> {

    return this.http
      .get<ApiResponse>(
        `${this.apiUrl}${endpoint}`,
        {
          headers: this.getHeaders()
        }
      )
      .pipe(
        map(response => this.decryptResponse<T>(response))
      );
  }

  
private post<T>(
  endpoint: string,
  payload: Record<string, any> = {}
): Observable<ApiResponse<T>> {

  const requestPayload = this.encryptPayload(payload);

  const headers = new HttpHeaders({
    'ClientKey': this.getClientKey(),
    'Content-Type': 'application/json'
  });

  return this.http
    .post<ApiResponse>(
      `${this.apiUrl}${endpoint}`,
      requestPayload,
      {
        headers: headers
      }
    )
    .pipe(
      map(response => this.decryptResponse<T>(response))
    );
}

  getDistrictList(): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetDistrictList');
  }

  getBlockList(
    districtCode: string
  ): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetBlockList', {
      districtCode
    });
  }

  getPanchayatList(
    districtCode: string,
    blockCode: string
  ): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetPanchayatList', {
      districtCode,
      blockCode
    });
  }

  getDepartmentList(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>('/Master/GetDepartment');
  }

  getDesignationList(): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetDesignationList');
  }

  getWardList(payload: any): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetWardList', payload);
  }

  getThanaList(payload: any): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetThanaList', payload);
  }

  getSchemeList(payload: any): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetSchemeList', payload);
  }

  getRoleList(): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetRoleList');
  }

  getDivisionList(payload: any): Observable<ApiResponse<any[]>> {
    return this.post<any[]>('/User/GetDivisionList', payload);
  }
   saveUserProfile(
  payload: Record<string, any>
): Observable<ApiResponse<any>> {
  return this.post<any>(
    '/UserProfile/SaveUserProfile',
    payload
  );
}
}
