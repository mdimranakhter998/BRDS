
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService, ApiResponse } from './auth-service';

export interface AddProfilePostingRequest {
  userId: string;
  designationId: string;
  districtCode: string;
  blockCode: string;
  panchayatCode: string;
  officeMobileNo: string;
  officeEmail: string;
  isPrimaryPosting: string;
  action_ById: string;
  action_IP: string;
  action_AppType: string;
  action_BrowserType: string;
}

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
      throw new Error(
        'Client key not found. Please login again.'
      );
    }

    return clientKey;
  }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'AuthToken': this.auth.authToken ?? '',
      'ClientKey': this.getClientKey(),
      'Content-Type': 'application/json'
    });
  }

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

  private decryptResponse<T>(
    response: ApiResponse
  ): ApiResponse<T> {

    let decryptedMessage = response.message;
    let decryptedData: any = response.data;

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
      catchError(err =>
        throwError(() => this.auth.decryptError(err))
      )
    );
  }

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
      catchError(err =>
        throwError(() => this.auth.decryptError(err))
      )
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
      map(response =>
        this.decryptResponse<T>(response)
      ),
      catchError(err =>
        throwError(() => this.auth.decryptError(err))
      )
    );
  }

  getDistrictList(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/Master/GetDistrictList'
    );
  }

  getUserDistrictList(): Observable<ApiResponse<any[]>> {
    return this.post<any[]>(
      '/User/GetDistrictList'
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
      { districtCode: districtCode.trim() }
    );
  }

  getPanchayatList(
    blockCode: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Master/GetPanchayatList',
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

    return this.post<any[]>(
      '/Master/GetWardList',
      payload
    );
  }

  getThanaList(
    payload: Record<string, any>
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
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

  /** Officers (one row per posting) who can be given a task at this location. Code '0' means "all". */
  getTaskAssignableOfficers(location: {
    districtCode: string;
    blockCode: string;
    panchayatCode: string;
  }): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Master/GetTaskAssignableOfficers',
      location
    );
  }

  getLocation(
    deptId: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Master/GetLocation',
      { deptId }
    );
  }

  getCheckList(
    deptId: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Master/GetCheckList',
      { deptId },
      { deptId }
    );
  }

  getAssetTypeList(
    deptId: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Master/GetAssetTypeList',
      { deptId }
    );
  }

  getAssetList(
    deptId: string,
    assetTypeId: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Master/GetAssetList',
      { deptId, assetTypeId }
    );
  }

  getTaskCategory(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/Master/GetTaskCategory'
    );
  }

  getTaskList(payload: {
    userId: string | number;
    userPostingId: string | number;
    fromDate: string;
    toDate: string;
  }): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Task/GetTaskList',
      {
        userId: String(payload.userId),
        userPostingId: String(payload.userPostingId),
        fromDate: payload.fromDate,
        toDate: payload.toDate
      }
    );
  }

  getMyTaskList(payload: {
    userId: string | number;
    userPostingId: string | number;
    fromDate: string;
    toDate: string;
  }): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Task/GetMyTaskList',
      {
        userId: String(payload.userId),
        userPostingId: String(payload.userPostingId),
        fromDate: payload.fromDate,
        toDate: payload.toDate
      }
    );
  }

  /**
   * Every checklist answer submitted for a task, by any officer (assignee or delegate).
   * Unlike GetTaskDetailsWithDocs, this does not need the submitter's userId.
   */
  getTaskResultsByTaskId(taskId: string | number): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/TaskResult/GetByTaskId',
      { taskId: this.auth.encrypt(String(taskId)) }
    );
  }

  /** Note: returns answers only when userId is the officer who submitted them (404 otherwise). */
  getTaskReport(
    userId: string,
    taskId: string
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/Task/GetTaskDetailsWithDocs',
      { userId, taskId }
    );
  }
getByAssignment(
  assignmentNo: string
): Observable<ApiResponse<any[]>> {

  const encryptedAssignmentNo = this.auth.encrypt(
    String(assignmentNo ?? '').trim()
  );

  console.log('Original Assignment No:', assignmentNo);
  console.log('Encrypted Assignment No:', encryptedAssignmentNo);

  return this.get<any[]>(
    '/TaskResult/GetByAssignment',
    {
      assignmentNo: encryptedAssignmentNo
    }
  );
}

  getDelegationUsers(
    assignmentId: string | number
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/TaskDelegation/GetDelegationUsers',
      {
        assignmentId: String(assignmentId)
      }
    );
  }

  delegateTask(payload: {
    assignmentId: string | number;
    delegatedToUserId: string | number;
    delegatedUserPostingId: string | number;
    delegatedRemarks: string;
  }): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/TaskDelegation/DelegateTask',
      {
        assignmentId: String(payload.assignmentId),
        delegatedToUserId: String(payload.delegatedToUserId),
        delegatedUserPostingId: String(payload.delegatedUserPostingId),
        delegatedRemarks: payload.delegatedRemarks
      }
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

  getUserProfileById(
    userId: string
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/UserProfile/GetUserProfileById',
      { userId: String(userId) }
    );
  }

  updateUserProfile(
    payload: Record<string, any>
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/UserProfile/UpdateUserProfile',
      payload
    );
  }

  deleteUserProfile(
    id: string | number
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/UserProfile/DeleteUserProfile',
      { id: String(id) }
    );
  }

  getUserProfilePosting(
    deptId: number | string,
    userId: number | string
  ): Observable<ApiResponse<any>> {

    return this.get<any>(
      '/User/GetProfilePosting',
      {
        deptId: this.auth.encrypt(String(deptId)),
        userId: this.auth.encrypt(String(userId))
      }
    );
  }

  addProfilePosting(
    payload: AddProfilePostingRequest[]
  ): Observable<ApiResponse<any>> {

    const requestPayload = payload.map(item => ({
      userId: this.auth.encrypt(
        String(item.userId ?? '')
      ),

      designationId: this.auth.encrypt(
        String(item.designationId ?? '')
      ),

      districtCode: this.auth.encrypt(
        String(item.districtCode ?? '')
      ),

      blockCode: this.auth.encrypt(
        String(item.blockCode ?? '')
      ),

      panchayatCode: this.auth.encrypt(
        String(item.panchayatCode ?? '')
      ),

      officeMobileNo: this.auth.encrypt(
        String(item.officeMobileNo ?? '')
      ),

      officeEmail: this.auth.encrypt(
        String(item.officeEmail ?? '')
      ),

      isPrimaryPosting: this.auth.encrypt(
        String(item.isPrimaryPosting ?? '')
      ),

      action_ById: this.auth.encrypt(
        String(item.action_ById ?? '')
      ),

      action_IP: item.action_IP ?? '',

      action_AppType: this.auth.encrypt(
        String(item.action_AppType ?? '')
      ),

      action_BrowserType: this.auth.encrypt(
        String(item.action_BrowserType ?? '')
      )
    }));

    return this.http.post<ApiResponse<any>>(
      `${this.apiUrl}/User/AddProfilePosting`,
      requestPayload,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response =>
        this.decryptResponse<any>(response)
      ),
      catchError(err =>
        throwError(() => this.auth.decryptError(err))
      )
    );
  }

  updateUserPostingStatus(payload: {
    postingId: string;
    isActive: string;
  }): Observable<ApiResponse<any>> {

    const requestPayload = {
      postingId: this.auth.encrypt(
        String(payload.postingId)
      ),
      isActive: this.auth.encrypt(
        payload.isActive
      )
    };

    return this.http.post<ApiResponse<any>>(
      `${this.apiUrl}/Master/UpdateUserPostingStatus`,
      requestPayload,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response =>
        this.decryptResponse<any>(response)
      ),
      catchError(err =>
        throwError(() => this.auth.decryptError(err))
      )
    );
  }

  // Role Mapping

  getUsers(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/RoleMapping/GetUsers'
    );
  }

  getRoles(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/RoleMapping/GetRoles'
    );
  }

  getUserAssignedRoles(
    userId: string | number,
    userPostingId: string | number
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/RoleMapping/GetUserAssignedRoles',
      {
        userId: String(userId),
        userPostingId: String(userPostingId)
      }
    );
  }

  saveRoles(payload: {
    userIds: number[];
    userPostingId: number;
    roleIds: number[];
    createdModifiedById: number | string;
    createdModifiedAppType: string;
    createdModifiedBrowserType: string;
  }): Observable<ApiResponse<any>> {

    const requestPayload = {
      clientKey: this.getClientKey(),

      userIds: this.auth.encrypt(
        JSON.stringify(payload.userIds)
      ),

      userPostingId: this.auth.encrypt(
        String(payload.userPostingId)
      ),

      roleIds: this.auth.encrypt(
        JSON.stringify(payload.roleIds)
      ),

      Created_Modified_ById: this.auth.encrypt(
        String(payload.createdModifiedById)
      ),

      Created_Modified_AppType: this.auth.encrypt(
        String(payload.createdModifiedAppType)
      ),

      Created_Modified_BrowserType: this.auth.encrypt(
        String(payload.createdModifiedBrowserType)
      )
    };

    return this.http.post<ApiResponse<any>>(
      `${this.apiUrl}/RoleMapping/SaveRoles`,
      requestPayload,
      {
        headers: this.getHeaders()
      }
    ).pipe(
      map(response =>
        this.decryptResponse<any>(response)
      ),
      catchError(error =>
        throwError(() => this.auth.decryptError(error))
      )
    );
  }

  // Role Permission

  getPRoles(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/RolePermission/GetRoles'
    );
  }

  getPermissions(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/RolePermission/GetPermissions'
    );
  }

  getMyPermissions(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/Additional/GetMyPermissions'
    );
  }

  getRolePermissions(
    roleId: number
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/RolePermission/GetRolePermissions',
      {
        roleId: String(roleId)
      }
    );
  }

  saveRolePermissions(
    payload: {
      roleId: number | string;
      permissionIds: number[];
      createdModifiedAppType: string;
      createdModifiedBrowserType: string;
    }
  ): Observable<ApiResponse<any>> {

    return this.post<any>(
      '/RolePermission/SaveRolePermissions',
      {
        roleId: String(payload.roleId),
        permissionIds: JSON.stringify(payload.permissionIds),
        created_Modified_AppType: payload.createdModifiedAppType,
        created_Modified_BrowserType: payload.createdModifiedBrowserType
      }
    );
  }

    getMyDashboard(): Observable<ApiResponse<any>> {
    return this.get<any>(
      '/Dashboard/GetMyDashboard'
    );
  }
  /** Uses the existing encrypted per-field API contract. Do not pre-encrypt values. */
  getDashboardDetails(payload: {
    reportType: string;
    filter?: string;
    search?: string;
    pageNo?: number;
    pageSize?: number;
    sortDirection?: 'ASC' | 'DESC';
  }): Observable<ApiResponse<any>> {
    return this.post<any>('/Dashboard/GetDashboardDetails', {
      reportType: payload.reportType,
      ...(payload.filter !== undefined ? { filter: payload.filter } : {}),
      ...(payload.search !== undefined ? { search: payload.search } : {}),
      pageNo: String(payload.pageNo ?? 1),
      pageSize: String(payload.pageSize ?? 25),
      sortDirection: payload.sortDirection ?? 'DESC'
    });
  }
   getDropdownBlockList(
    districtCode: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Dropdown/GetBlockList',
      { districtCode: districtCode.trim() }
    );
  }

  getDropdownPanchayatList(
    blockCode: string
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Dropdown/GetPanchayatList',
      { blockCode: blockCode.trim() }
    );
  }


getDropdownDepartmentList(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/Dropdown/GetDepartment'
    );
  }

getDropdownDesignationList(): Observable<ApiResponse<any[]>> {
  return this.get<any[]>('/Dropdown/GetDesignationList').pipe(
    map(response => {
      const activePosting = this.auth.currentPosting();

      if (!activePosting) {
        return {
          ...response,
          data: []
        };
      }

      const hasValue = (value: any): boolean =>
        value !== null &&
        value !== undefined &&
        String(value).trim() !== '' &&
        Number(value) !== 0;

      // Determine active posting level from location codes
      let postingLevel = 1; // State

      if (hasValue(activePosting.PanchayatCode)) {
        postingLevel = 4;
      } else if (hasValue(activePosting.BlockCode)) {
        postingLevel = 3;
      } else if (hasValue(activePosting.DistrictCode)) {
        postingLevel = 2;
      }

      const data = Array.isArray(response.data)
        ? response.data
        : [];

      const filteredData = data.filter((item: any) => {
        const userTypeId = Number(item.UserTypeId);

        return userTypeId >= postingLevel && userTypeId <= 4;
      });

      return {
        ...response,
        data: filteredData
      };
    })
  );
}

getDropdownDistrictList(): Observable<ApiResponse<any[]>> {
    return this.get<any[]>(
      '/Dropdown/GetDistrictList'
    );
  }
   getDropdownWardList(
    payload: Record<string, any>
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Dropdown/GetWardList',
      payload
    );
  }

  getDropdownThanaList(
    payload: Record<string, any>
  ): Observable<ApiResponse<any[]>> {

    return this.post<any[]>(
      '/Dropdown/GetThanaList',
      payload
    );
  }


}
