
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class MasterService {

  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl;

  // District List
  getDistrictList(clientKey: string): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/User/GetDistrictList`,
      { clientKey }
    );
  }

  // Block List
  getBlockList(
    clientKey: string,
    districtCode: string
  ): Observable<any> {

    return this.http.post<any>(
      `${this.apiUrl}/User/GetBlockList`,
      {
        clientKey,
        districtCode
      }
    );
  }

  // Panchayat List
  getPanchayatList(
    clientKey: string,
    districtCode: string,
    blockCode: string
  ): Observable<any> {

    return this.http.post<any>(
      `${this.apiUrl}/User/GetPanchayatList`,
      {
        clientKey,
        districtCode,
        blockCode
      }
    );
  }

  // Ward List
  getWardList(payload: any): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/User/GetWardList`,
      payload
    );
  }

  // Thana List
  getThanaList(payload: any): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/User/GetThanaList`,
      payload
    );
  }

  // Scheme List
  getSchemeList(payload: any): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/User/GetSchemeList`,
      payload
    );
  }

  // Role List
  getRoleList(clientKey: string): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/User/GetRoleList`,
      { clientKey }
    );
  }

  // Division List
  getDivisionList(payload: any): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/User/GetDivisionList`,
      payload
    );
  }

}
