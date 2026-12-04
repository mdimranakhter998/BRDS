
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ViewChild,
  AfterViewInit
} from '@angular/core';

import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import type { UserRecord } from '../user/user';

import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css'
})
export class UserList implements OnChanges, AfterViewInit {

  @Input() users: UserRecord[] = [];
  @Input() roles: string[] = [];

  @Output() add = new EventEmitter<void>();
  @Output() edit = new EventEmitter<UserRecord>();
  @Output() delete = new EventEmitter<UserRecord>();
  @Output() assignRole = new EventEmitter<{
    user: UserRecord;
    role: string;
  }>();

  displayedColumns: string[] = [
    'serial',
    'role',
    'name',
    'dob',
    'gender',
    'aadhaar',
    'designation',
    'district',
    'block',
    'panchayat',
    'email',
    'phone',
    'altPhone',
    'assignRole',
    'actions'
  ];

  dataSource = new MatTableDataSource<UserRecord>([]);

  searchTerm = '';
  selectedRoles: { [id: number]: string } = {};

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  get assignedRolesCount(): number {
    return this.users.filter(user => !!user.role).length;
  }

  constructor() {

    this.dataSource.filterPredicate = (data: UserRecord, filter: string) => {

      const searchData = [
        data.role,
        data.name,
        data.designation,
        data.district,
        data.block,
        data.panchayat,
        data.aadhaar,
        data.dob,
        data.gender,
        data.email,
        data.phone,
        data.altPhone
      ].join(' ').toLowerCase();

      return searchData.includes(filter);
    };

    this.dataSource.sortingDataAccessor = (
      item: UserRecord,
      property: string
    ): string | number => {

      if (property === 'dob') {
        return item.dob ? new Date(item.dob).getTime() : 0;
      }

      const value = item[property as keyof UserRecord];

      return typeof value === 'string'
        ? value.toLowerCase()
        : value as number;
    };
  }

  ngOnChanges(changes: SimpleChanges): void {

    if (changes['users']) {

      this.dataSource.data = [...this.users];

      this.users.forEach(user => {
        if (this.selectedRoles[user.id] === undefined) {
          this.selectedRoles[user.id] = user.role;
        }
      });
    }

    if (changes['roles']) {
      this.roles = [...this.roles];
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

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.dataSource.filter = '';

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  editUser(user: UserRecord): void {
    this.edit.emit(user);
  }

  deleteUser(user: UserRecord): void {
    this.delete.emit(user);
  }

  saveAssignedRole(user: UserRecord): void {

    const selectedRole = this.selectedRoles[user.id];

    if (!selectedRole || selectedRole === user.role) {
      return;
    }

    this.assignRole.emit({
      user,
      role: selectedRole
    });
  }
}
