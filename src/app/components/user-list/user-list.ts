
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ViewChild,
  OnInit
} from '@angular/core';

import { CommonModule, DatePipe } from '@angular/common';
import type { UserRecord } from '../user/user';
import { MasterService } from '../../services/master-service';
import { AuthService } from '../../services/auth-service';

import {
  MatTableModule,
  MatTableDataSource,
  
} from '@angular/material/table';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import Swal from 'sweetalert2';
import {
  MatSortModule,
  MatSort
} from '@angular/material/sort';

import {
  MatPaginatorModule,
  MatPaginator
} from '@angular/material/paginator';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatSlideToggleModule
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css'
})
export class UserList implements OnInit, OnChanges {

  constructor(
    private masterService: MasterService,
    private auth: AuthService
  ) {}

  @Input() users: UserRecord[] = [];
  @Input() roles: string[] = [];

  @Output() add = new EventEmitter<void>();
  @Output() edit = new EventEmitter<UserRecord>();
  @Output() delete = new EventEmitter<UserRecord>();
  @Output() posting = new EventEmitter<UserRecord>();

  get canCreateUser(): boolean {
    return this.auth.hasPermission('USER_ADD');
  }

  get canEditUser(): boolean {
    return this.auth.hasPermission('USER_EDIT');
  }

  get canDeleteUser(): boolean {
    return this.auth.hasPermission('USER_DELETE');
  }

  get canManagePosting(): boolean {
    return this.auth.hasPermission('USER_POSTING');
  }

  get displayedColumns(): string[] {
    const columns = [
      'serial',
      'department',
      'username',
      'name',
      // 'dob',
      'gender',
      'designation',
      'district',
      'block',
       'panchayat',
      'email',
      'phone',
      // 'altPhone'
    ];

    if (this.canDeleteUser) {
      columns.push('status');
    }

    if (this.canEditUser || this.canDeleteUser || this.canManagePosting) {
      columns.push('actions');
    }

    return columns;
  }

  dataSource = new MatTableDataSource<UserRecord>([]);

  searchTerm = '';
  loading = true;
  loadError = false;

  @ViewChild(MatSort)
  set matSort(sort: MatSort | undefined) {
    if (sort) {
      this.dataSource.sort = sort;
    }
  }

  paginator?: MatPaginator;

  @ViewChild(MatPaginator)
  set matPaginator(paginator: MatPaginator | undefined) {
    if (paginator) {
      this.paginator = paginator;
      this.dataSource.paginator = paginator;
    }
  }

  ngOnInit(): void {

    this.dataSource.filterPredicate = (
      data: UserRecord,
      filter: string
    ) => {

      const searchData = [
        data.department,
        data.username,
        data.name,
        data.designation,
        data.district,
        data.block,
        data.panchayat,
        data.gender,
        data.email,
        data.phone,
        data.altPhone,
        data.dob,
        data.isActive
      ].join(' ').toLowerCase();

      return searchData.includes(filter);
    };

    this.dataSource.sortingDataAccessor = (
      item: UserRecord,
      property: string
    ): string | number => {

      if (property === 'dob') {
        return item.dob
          ? new Date(item.dob).getTime()
          : 0;
      }

      const value = (item as any)[property];

      return value === null || value === undefined
        ? ''
        : String(value).toLowerCase();
    };

    this.loadUsers();
  }

toggleUserStatus(user: UserRecord, checked: boolean): void {
  if (!this.canDeleteUser) {
    return;
  }

  const oldStatus = user.isActive;
  const userName = user.name || 'Selected User';

  Swal.fire({
    title: 'Confirm User Status Update',
    html: `
      Are you sure you want to change the account status of
      <strong>${userName}</strong> to
      <strong style="color:${checked ? '#198754' : '#dc3545'}">
        ${checked ? 'Active' : 'Deactivate'}
      </strong>?
    `,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: checked ? 'Confirm Activation' : 'Confirm Deactivation',
    cancelButtonText: 'Cancel',
    confirmButtonColor: checked ? '#198754' : '#dc3545',
    cancelButtonColor: '#6c757d',
    reverseButtons: true,
    allowOutsideClick: false
  }).then(result => {

    if (!result.isConfirmed) {
      user.isActive = oldStatus;
      this.dataSource.data = [...this.dataSource.data];
      return;
    }

    this.masterService.deleteUserProfile(user.id).subscribe({

      next: (response: any) => {
          console.log('User Status Update Response:', response);
        if (response?.status===true) {

          Swal.fire({
            icon: 'success',
            title: 'Status Updated Successfully!',
            text: `${userName} is now ${checked ? 'Active' : 'Deactivate'}.`,
            timer: 1800,
            showConfirmButton: false
          });

          this.loadUsers();

        } else {

          user.isActive = oldStatus;
          this.dataSource.data = [...this.dataSource.data];

          Swal.fire({
            icon: 'error',
            title: 'Update Failed!',
            text: response?.message || 'Unable to update user status.'
          });

        }

      },

      error: error => {

        user.isActive = oldStatus;
        this.dataSource.data = [...this.dataSource.data];

        Swal.fire({
          icon: 'error',
          title: 'Error!',
          text: 'Something went wrong while updating user status.'
        });

        console.error('User Status API Error:', error);

      }

    });

  });
}
  getGender(gender: string | null | undefined): string {

    switch (gender?.trim().toUpperCase()) {

      case 'M':
        return 'Male';

      case 'F':
        return 'Female';

      case 'O':
        return 'Other';

      default:
        return '-';
    }
  }
getLocationName(
  code: string | number | null | undefined,
  name: string | null | undefined
): string {

  if (code !== null && code !== undefined && String(code).trim() === '0') {
    return 'All';
  }

  return String(name ?? '').trim() || '-';
}
  private extractUserArray(response: any): any[] {
    let payload: any = response?.data ?? response;

    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        return [];
      }
    }

    if (Array.isArray(payload)) {
      return payload;
    }

    if (payload && typeof payload === 'object') {
      const possibleLists = [
        payload.data,
        payload.Data,
        payload.users,
        payload.Users,
        payload.items,
        payload.Items,
        payload.list,
        payload.List,
        payload.records,
        payload.Records
      ];

      for (const value of possibleLists) {
        if (Array.isArray(value)) {
          return value;
        }

        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
              return parsed;
            }
          } catch {
            // Continue checking the other known response properties.
          }
        }
      }

      if (payload.Id || payload.UserRecordId || payload.UserId) {
        return [payload];
      }
    }

    return [];
  }

  loadUsers(): void {
    this.loading = true;
    this.loadError = false;

    this.masterService.getUserProfileList().subscribe({
      next: response => {
        console.log('GetUserProfileList API Response:', response);

        const list = this.extractUserArray(response);

        const mappedUsers = list.map((item: any) => ({
          id: Number(item.Id ?? item.UserRecordId ?? item.id ?? 0),
          username: item.UserId ?? item.Username ?? item.username ?? '-',
          profileId: item.ProfileId ?? item.profileId ?? item.UserRecordId,
          deptId: item.DeptId ?? item.deptId ?? '',
          profileTypeId: item.ProfileTypeId ?? item.profileTypeId,
          department: item.DepName ?? item.DepartmentName ?? item.department ?? '-',
          name: String(item.Name ?? item.name ?? '').trim() || '-',
          gender: this.getGender(item.Gender ?? item.gender),
          dob: item.DOB ?? item.Dob ?? item.dob ?? null,
          designation: item.DesignationName ?? item.designationName ?? '-',
          district: this.getLocationName(
            item.DistrictCode ?? item.DistCode ?? item.districtCode,
            item.DistName ?? item.DistrictName ?? item.districtName
          ),

          block: this.getLocationName(
            item.BlockCode ?? item.BlokCode ?? item.blockCode,
            item.BlokName ?? item.BlockName ?? item.blockName
          ),

        panchayat: this.getLocationName(
          item.PanchayatCode ?? item.PanchayatId ?? item.panchayatCode,
          item.PanchayatName ?? item.panchayatName
        ),
          email: String(item.Email ?? item.email ?? '').trim() || '-',
          phone: String(item.MobileNo ?? item.Phone ?? item.mobileNo ?? '').trim() || '-',
          altPhone: String(item.AlternateMobileNo ?? item.alternateMobileNo ?? '').trim() || '-',
          aadhaar: '',
          employmentType: item.IsPermanent ?? item.isPermanent ?? '',
          isActive: item.IsActive ?? item.isActive ?? 'N'
        } as UserRecord));

        this.users = mappedUsers;
        this.dataSource.data = [...mappedUsers];
        this.dataSource.filter = this.searchTerm.trim().toLowerCase();
        this.loading = false;

        if (this.paginator) {
          this.paginator.firstPage();
        }

        console.log('Mapped User List:', mappedUsers);
      },
      error: error => {
        console.error('User List API Error:', error);
        this.users = [];
        this.dataSource.data = [];
        this.loadError = true;
        this.loading = false;
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['users'] && !changes['users'].firstChange) {

      this.dataSource.data = [...this.users];

    }

  }

  applyFilter(event: Event): void {

    const value = (event.target as HTMLInputElement).value;

    this.searchTerm = value;
    this.dataSource.filter = value.trim().toLowerCase();

    this.dataSource.paginator?.firstPage();

  }

  clearSearch(): void {

    this.searchTerm = '';
    this.dataSource.filter = '';

    this.dataSource.paginator?.firstPage();

  }

  editUser(user: UserRecord): void {
    if (!this.canEditUser) {
      return;
    }
    this.edit.emit(user);
  }

  openUserPosting(user: UserRecord): void {
    if (!this.canManagePosting) {
      return;
    }

    console.log('Opening User Posting:', user);

    this.posting.emit(user);

  }

  deleteUser(user: UserRecord): void {
    if (!this.canDeleteUser) {
      return;
    }
    this.delete.emit(user);
  }

}
