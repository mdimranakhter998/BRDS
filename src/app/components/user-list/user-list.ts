
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ViewChild,
  AfterViewInit,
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
export class UserList implements OnInit, OnChanges, AfterViewInit {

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
      'dob',
      'gender',
      'designation',
      'district',
      'block',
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
  loading = false;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  ngOnInit(): void {

    this.dataSource.filterPredicate = (
      data: UserRecord,
      filter: string
    ) => {

      const searchData = [
        data.department,
        data.name,
        data.designation,
        data.district,
        data.block,
        data.gender,
        data.email,
        data.phone,
        data.altPhone,
        data.dob,
        (data as any).isActive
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

  loadUsers(): void {

    this.loading = true;

    const loggedInUser = this.auth.user() as any;
    const loggedInDeptId = loggedInUser?.Department?.Id ?? '';

    console.log('Logged-in Department ID:', loggedInDeptId);

    this.masterService.getUserProfileList().subscribe({

      next: response => {

        const list = Array.isArray(response.data)
          ? response.data
          : [];

        const mappedUsers = list.map((item: any) => {

          return {

            id: item.Id ?? item.id,
            username: item.UserId  || '-',
            profileId: item.ProfileId ?? item.profileId,

            deptId: String(loggedInDeptId),

            profileTypeId: item.ProfileTypeId,

            department: item.DepName || '-',

            name: item.Name?.trim() || '-',

            gender: this.getGender(item.Gender),

            dob: item.DOB || null,

            designation: item.DesignationName || '-',

            district: item.DistName || '-',

            block: item.BlokName || '-',

            panchayat: '-',

            email: item.Email?.trim() || '-',

            phone: item.MobileNo?.trim() || '-',

            altPhone: item.AlternateMobileNo?.trim() || '-',

            aadhaar: '',

            employmentType: item.IsPermanent,

            isActive: item.IsActive

          } as UserRecord;

        });

        this.users = mappedUsers;
        this.dataSource.data = mappedUsers;

        this.loading = false;

        console.log('Mapped User List:', mappedUsers);

      },

      error: error => {

        console.error('User List API Error:', error);

        this.users = [];
        this.dataSource.data = [];

        this.loading = false;

      }

    });

  }

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['users'] && !changes['users'].firstChange) {

      this.dataSource.data = [...this.users];

    }

  }

  ngAfterViewInit(): void {

    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;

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
