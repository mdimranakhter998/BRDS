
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

import {
  MatTableModule,
  MatTableDataSource
} from '@angular/material/table';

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
    MatTooltipModule
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css'
})
export class UserList implements OnInit, OnChanges, AfterViewInit {

  constructor(private masterService: MasterService) {}

  @Input() users: UserRecord[] = [];
  @Input() roles: string[] = [];

  @Output() add = new EventEmitter<void>();
  @Output() edit = new EventEmitter<UserRecord>();
  @Output() delete = new EventEmitter<UserRecord>();
  @Output() posting = new EventEmitter<UserRecord>();

  displayedColumns: string[] = [
    'serial',
    'department',
    'name',
    'dob',
    'gender',
    'designation',
    'district',
    'block',
    'email',
    'phone',
    'altPhone',
    'status',
    'actions'
  ];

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

    this.masterService.getUserProfileList().subscribe({

      next: response => {

        const list = Array.isArray(response.data)
          ? response.data
          : [];

        const mappedUsers = list.map((item: any) => {

          return {

            id: item.Id ?? item.id,

            profileId: item.ProfileId ?? item.profileId,

            deptId: item.DeptId ??
                    item.DepartmentId ??
                    item.DepId ??
                    item.deptId,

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
    this.edit.emit(user);
  }

openUserPosting(user: UserRecord): void {

  console.log('Opening User Posting:', user);

  this.posting.emit(user);

}

  deleteUser(user: UserRecord): void {
    this.delete.emit(user);
  }

}
