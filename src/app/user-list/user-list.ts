
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import type { UserRecord } from '../components/user/user';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NgSelectModule
  ],
  templateUrl: './user-list.html',
  styleUrl: './user-list.css'
})
export class UserList implements OnChanges {
  @Input() users: UserRecord[] = [];
  @Input() roles: string[] = [];

  @Output() add = new EventEmitter<void>();
  @Output() edit = new EventEmitter<UserRecord>();
  @Output() delete = new EventEmitter<number>();
  @Output() assignRole = new EventEmitter<{ id: number; role: string }>();

  searchTerm = '';
  currentPage = 1;
  pageSize = 5;

  selectedRoles: { [id: number]: string } = {};

  ngOnChanges(changes: SimpleChanges) {
    if (changes['users']) {
      this.users.forEach(user => {
        if (this.selectedRoles[user.id] === undefined) {
          this.selectedRoles[user.id] = user.role;
        }
      });

      this.currentPage = Math.min(
        this.currentPage,
        Math.max(1, this.totalPages)
      );
    }
  }

  get filteredUsers(): UserRecord[] {
    const term = this.searchTerm.trim().toLowerCase();

    if (!term) {
      return this.users;
    }

    return this.users.filter(user =>
      [
        user.role,
        user.name,
        user.designation,
        user.district,
        user.block,
        user.panchayat,
        user.aadhaar,
        user.dob,
        user.gender,
        user.email,
        user.phone,
        user.altPhone
      ].some(value =>
        String(value ?? '').toLowerCase().includes(term)
      )
    );
  }

  get paginatedUsers(): UserRecord[] {
    const start = (this.currentPage - 1) * this.pageSize;

    return this.filteredUsers.slice(
      start,
      start + this.pageSize
    );
  }

  get totalPages(): number {
    return Math.ceil(this.filteredUsers.length / this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from(
      { length: this.totalPages },
      (_, index) => index + 1
    );
  }

  get startRecord(): number {
    return this.filteredUsers.length
      ? (this.currentPage - 1) * this.pageSize + 1
      : 0;
  }

  get endRecord(): number {
    return Math.min(
      this.currentPage * this.pageSize,
      this.filteredUsers.length
    );
  }

  get assignedRolesCount(): number {
    return this.users.filter(user => !!user.role).length;
  }

  onSearch(value: string) {
    this.searchTerm = value;
    this.currentPage = 1;
  }

  onPageSizeChange(value: number | string) {
    this.pageSize = Number(value);
    this.currentPage = 1;
  }

  changePage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  editUser(user: UserRecord) {
    this.edit.emit(user);
  }

  deleteUser(id: number) {
    this.delete.emit(id);
  }

  saveAssignedRole(user: UserRecord) {
    const role = this.selectedRoles[user.id];

    if (!role) {
      return;
    }

    this.assignRole.emit({
      id: user.id,
      role
    });
  }
}
