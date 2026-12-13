
    import { Injectable, inject } from '@angular/core';
    import { HttpClient, HttpHeaders } from '@angular/common/http';
    import { Observable, catchError, map, throwError } from 'rxjs';

    import { environment } from '../../environments/environment';
    import { AuthService, ApiResponse } from './auth-service';

    @Injectable({
      providedIn: 'root'
    })
    export class MasterService {

      private http = inject(HttpClient);
      private auth = inject(AuthService);

      private apiUrl = environment.apiUrl;

      // Get Client Key
      private getClientKey(): string {

        const clientKey = this.auth.clientKey;

        if (!clientKey) {
          throw new Error(
            'Client key not found. Please login again.'
          );
        }

        return clientKey;
      }

      // Common Headers
      private getHeaders(): HttpHeaders {

        return new HttpHeaders({
          'AuthToken': this.auth.authToken ?? '',
          'ClientKey': this.getClientKey(),
          'Content-Type': 'application/json'
        });
      }

      // Encrypt Complete Request Payload
      // private encryptPayload(
      //   payload: Record<string, any> = {}
      // ): Record<string, any> {

      //   const encryptedPayload: Record<string, any> = {
      //     clientKey: this.getClientKey()
      //   };

      //   Object.keys(payload).forEach(key => {
      //     encryptedPayload[key] = this.encryptValue(payload[key]);
      //   });

      //   return encryptedPayload;
      // }
private encryptPayload(
  payload: Record<string, any> = {}
): Record<string, any> {

  const encryptedPayload: Record<string, any> = {
    clientKey: this.getClientKey()
  };

  Object.keys(payload).forEach(key => {
    encryptedPayload[key] = this.encryptValue(payload[key]);
  });

  return encryptedPayload;
}
      // private encryptValue(value: any): any {
      //   if (value === null || value === undefined) {
      //     return value;
      //   }

      //   if (Array.isArray(value)) {
      //     return value.map(item => this.encryptValue(item));
      //   }

      //   if (typeof value === 'object') {
      //     return Object.fromEntries(
      //       Object.entries(value).map(([key, item]) => [key, this.encryptValue(item)])
      //     );
      //   }

      //   return this.auth.encrypt(value);
      // }
private encryptValue(value: any): any {

  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(item => this.encryptValue(item));
  }

  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        this.encryptValue(item)
      ])
    );
  }

  return this.auth.encrypt(value);
} 
      // Decrypt API Response
      private decryptResponse<T>(
        response: ApiResponse
      ): ApiResponse<T> {

        let decryptedMessage = response.message;
        let decryptedData: any = response.data;

        // Decrypt Message
        if (
          typeof response.message === 'string' &&
          response.message !== ''
        ) {

          try {

            decryptedMessage = this.auth.decryptText(
              response.message
            );

          } catch (error) {

            console.warn(
              'Message Decryption Skipped:',
              error
            );

          }
        }

        // Decrypt Data
        if (
          response.data !== null &&
          response.data !== undefined &&
          response.data !== ''
        ) {

          try {

            decryptedData = this.auth.decrypt<T>(
              response.data
            );

          } catch (error) {

            console.error(
              'Data Decryption Error:',
              error
            );

            throw error;
          }
        }

        return {
          ...response,
          message: decryptedMessage,
          data: decryptedData
        };
      }

      // Common GET
      private get<T>(
        endpoint: string,
        params: Record<string, string> = {}
      ): Observable<ApiResponse<T>> {

        return this.http.get<ApiResponse>(
          `${this.apiUrl}${endpoint}`,
          {
            headers: this.getHeaders(),
            params
          }
        ).pipe(

          map(response =>
            this.decryptResponse<T>(response)
          ),
          catchError(err => throwError(() => this.auth.decryptError(err)))

        );
      }

      // Common POST
      private post<T>(
        endpoint: string,
        payload: Record<string, any> = {},
        params: Record<string, string> = {}
      ): Observable<ApiResponse<T>> {

        const requestPayload = this.encryptPayload(payload);

        return this.http.post<ApiResponse>(
          `${this.apiUrl}${endpoint}`,
          requestPayload,
          {
            headers: this.getHeaders(),
            params
          }
        ).pipe(

          map(response =>
            this.decryptResponse<T>(response)
          ),
          catchError(err => throwError(() => this.auth.decryptError(err)))

        );
      }
      private put<T>(
    endpoint: string,
    payload: Record<string, any> = {}
  ): Observable<ApiResponse<T>> {

    const requestPayload = this.encryptPayload(payload);

    return this.http.put<ApiResponse>(
      `${this.apiUrl}${endpoint}`,
      requestPayload,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response => this.decryptResponse<T>(response)),
      catchError(err =>
        throwError(() => this.auth.decryptError(err))
      )
    );
  }

      // =====================================
      // MASTER API METHODS
      // =====================================

      getDistrictList(): Observable<ApiResponse<any[]>> {
        return this.get<any[]>(
          '/Master/GetDistrictList'
        );
      }

      getSubDivisionList(
        districtCode: string
      ): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Master/GetSubDivisionList',
          { districtCode: districtCode.trim() }
        );
      }

      getBlockList(
        districtCode: string
      ): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Master/GetBlockList',
          {},
          { districtCode: districtCode.trim() }
        );
      }

      getPanchayatList(
        districtCode: string,
        blockCode: string
      ): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Master/GetPanchayatList',
          {},
          { blockCode: blockCode.trim() }
        );
      }

      getDepartmentList(): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetDepartment'
        );
      }

      getDesignationList(): Observable<ApiResponse<any[]>> {

    return this.get<any[]>(
      '/Master/GetDesignationList'
    );

  }

      getWardList(
        payload: Record<string, any>
      ): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetWardList',
          payload
        );
      }

      getThanaList(
        payload: Record<string, any>
      ): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetThanaList',
          payload
        );
      }

      getSchemeList(
        payload: Record<string, any>
      ): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetSchemeList',
          payload
        );
      }

      getRoleList(): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetRoleList'
        );
      }

      getProfileTypeList(): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetProfileTypeList'
        );
      }

      manageRole(
        payload: Record<string, any>
      ): Observable<ApiResponse<any>> {

        return this.post<any>(
          '/UserProfile/ManageRole',
          payload
        );
      }

      manageDesignation(
        payload: Record<string, any>
      ): Observable<ApiResponse<any>> {

        return this.post<any>(
          '/UserProfile/ManageDesignation',
          payload
        );
      }

      getDivisionList(
        payload: Record<string, any>
      ): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetDivisionList',
          payload
        );
      }

      getProfileList(): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetProfileList'
        );
      }

      getLocation(deptId: string): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Master/GetLocation',
          {},
          { deptId }
        );
      }

      getCheckList(deptId: string): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Master/GetCheckList',
          { deptId },
          { deptId }
        );
      }

      getTaskCategory(): Observable<ApiResponse<any[]>> {

        return this.get<any[]>(
          '/Master/GetTaskCategory'
        );
      }

      getTaskList(deptId: string): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Task/GetTask',
          { deptId }
        );
      }

      getTaskCheckList(deptId: string, taskId: string): Observable<ApiResponse<any[]>> {

        return this.post<any[]>(
          '/Task/GetTaskCheckList',
          { deptId, taskId }
        );
      }

      createTask(
        payload: Record<string, any>
      ): Observable<ApiResponse<any>> {

        return this.post<any>(
          '/Task/TaskCreation',
          payload
        );
      }

      saveUserProfile(
        payload: Record<string, any>
      ): Observable<ApiResponse<any>> {

        return this.post<any>(
          '/UserProfile/SaveUserProfile',
          payload
        );
      }
      getUserProfileList(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/UserProfile/GetUserProfileList'
    );
  }
  // Get User Profile By ID
  getUserProfileById(
    userId: string
  ): Observable<ApiResponse<any>> {

    const encryptedUserId = this.auth.encrypt(userId);

    const endpoint =
      `/UserProfile/GetUserProfileById?UserId=${encodeURIComponent(encryptedUserId)}`;

    return this.get<any>(endpoint);
  }
  // Update User Profile
  updateUserProfile(
    payload: Record<string, any>
  ): Observable<ApiResponse<any>> {

    return this.put<any>(
      '/UserProfile/UpdateUserProfile',
      payload
    );
  }

  // Delete User Profile
  deleteUserProfile(
    id: string | number
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/UserProfile/DeleteUserProfile',
      { id: String(id) }
    );
  }
  // Get User Profile Posting Details
  getUserProfilePosting(
    deptId: number | string,
    profileId: number | string
  ): Observable<ApiResponse<any>> {

    const endpoint =
      `/User/GetProfilePosting?deptId=${encodeURIComponent(String(deptId))}&profileId=${encodeURIComponent(String(profileId))}`;

    return this.get<any>(endpoint);
  }


//   addProfilePosting(
//   payload: Record<string, any>[]
// ): Observable<ApiResponse<any>> {

//   const requestPayload = payload.map(item => {

//     const encryptedItem: Record<string, any> = {};

//     Object.keys(item).forEach(key => {
//       const value = item[key];

//       encryptedItem[key] =
//         value !== null && value !== undefined
//           ? this.auth.encrypt(value)
//           : value;
//     });

//     return encryptedItem;
//   });

//   return this.http.post<ApiResponse>(
//     `${this.apiUrl}/User/AddProfilePosting`,
//     requestPayload,
//     {
//       headers: this.getHeaders()
//     }
//   ).pipe(
//     map(response => this.decryptResponse<any>(response)),
//     catchError(err =>
//       throwError(() => this.auth.decryptError(err))
//     )
//   );
// }
addProfilePosting(
  payload: Record<string, any>[]
): Observable<ApiResponse<any>> {

  return this.http.post<ApiResponse<any>>(
    `${this.apiUrl}/User/AddProfilePosting`,
    payload,
    {
      headers: this.getHeaders()
    }
  ).pipe(
    catchError(err =>
      throwError(() => err)
    )
  );
}
 updateProfilePostingStatus(payload: {
  id: number;
  isActive: string;
  actionById: number;
}) {
  return this.http.post<any>(
    'YOUR_API_ENDPOINT',
    payload
  );
}
getUsers(): Observable<ApiResponse<any[]>> {
  return this.get<any[]>('/RoleMapping/GetUsers');
}

getRoles(): Observable<ApiResponse<any[]>> {
  return this.get<any[]>('/RoleMapping/GetRoles');
}

getAssignedRoles(): Observable<ApiResponse<any[]>> {
  return this.get<any[]>('/RoleMapping/GetAssignedRoles');
}

saveRoles(payload: Record<string, any>): Observable<ApiResponse<any>> {

  const requestPayload = {
    clientKey: this.getClientKey(),
    userIds: payload['userIds'],
    roleIds: payload['roleIds'],
    Created_Modified_ById: this.auth.encrypt(payload['Created_Modified_ById']),
    Created_Modified_AppType: this.auth.encrypt(payload['Created_Modified_AppType']),
    Created_Modified_BrowserType: this.auth.encrypt(payload['Created_Modified_BrowserType'])
  };

  return this.http.post<ApiResponse<any>>(
    `${this.apiUrl}/RoleMapping/SaveRoles`,
    requestPayload,
    {
      headers: this.getHeaders()
    }
  ).pipe(
    map(response => this.decryptResponse<any>(response)),
    catchError(err =>
      throwError(() => this.auth.decryptError(err))
    )
  );
}
getMyTaskList(payload: {
  deptId: string | number;
  profileId: string | number;
  profilePostingId: string | number;
  toDate: string;
}): Observable<ApiResponse<any[]>> {

  return this.post<any[]>(
    '/Task/GetTaskList',
    payload
  );
}

    }
