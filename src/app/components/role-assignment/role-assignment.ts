
import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

export interface UserOption {
  userId: string;
  name: string;
  email?: string;
}

export interface RoleOption {
  id: string;
  name: string;
}

export interface RoleAssignmentPayload {
  mode: 'single' | 'multiple';
  assignments: {
    userId: string;
    roleIds: string[];
  }[];
}

@Component({
  selector: 'app-role-assignment',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './role-assignment.html',
  styleUrl: './role-assignment.css'
})
export class RoleAssignment {

  private router = inject(Router);

  @Input() users: UserOption[] = [];
  @Input() roles: RoleOption[] = [];

  @Output() saveAssignment =
    new EventEmitter<RoleAssignmentPayload>();

  mode: 'single' | 'multiple' = 'single';

  selectedUserId: string | null = null;
  selectedUserIds: string[] = [];
  selectedRoleIds: string[] = [];

  userSearch = '';
  roleSearch = '';

  get filteredUsers(): UserOption[] {

    const search = this.userSearch.trim().toLowerCase();

    if (!search) {
      return this.users;
    }

    return this.users.filter(user =>
      user.name.toLowerCase().includes(search) ||
      user.userId.toLowerCase().includes(search) ||
      (user.email ?? '').toLowerCase().includes(search)
    );
  }

  get filteredRoles(): RoleOption[] {

    const search = this.roleSearch.trim().toLowerCase();

    if (!search) {
      return this.roles;
    }

    return this.roles.filter(role =>
      role.name.toLowerCase().includes(search) ||
      role.id.toLowerCase().includes(search)
    );
  }

  get selectedUsers(): UserOption[] {

    const ids = this.mode === 'single'
      ? (this.selectedUserId ? [this.selectedUserId] : [])
      : this.selectedUserIds;

    return this.users.filter(user =>
      ids.includes(user.userId)
    );
  }

  get selectedRoles(): RoleOption[] {

    return this.roles.filter(role =>
      this.selectedRoleIds.includes(role.id)
    );
  }

  get totalAssignments(): number {

    return this.selectedUsers.length *
      this.selectedRoleIds.length;
  }

  changeMode(mode: 'single' | 'multiple'): void {

    this.mode = mode;
    this.selectedUserId = null;
    this.selectedUserIds = [];
    this.selectedRoleIds = [];
    this.userSearch = '';
    this.roleSearch = '';
  }

  toggleUser(userId: string): void {

    if (this.mode === 'single') {

      this.selectedUserId =
        this.selectedUserId === userId ? null : userId;

      return;
    }

    if (this.selectedUserIds.includes(userId)) {

      this.selectedUserIds =
        this.selectedUserIds.filter(id => id !== userId);

    } else {

      this.selectedUserIds = [
        ...this.selectedUserIds,
        userId
      ];
    }
  }

  isUserSelected(userId: string): boolean {

    return this.mode === 'single'
      ? this.selectedUserId === userId
      : this.selectedUserIds.includes(userId);
  }

  selectAllUsers(): void {

    if (this.mode === 'single') {
      return;
    }

    const visibleIds = this.filteredUsers.map(user => user.userId);

    this.selectedUserIds = [
      ...new Set([...this.selectedUserIds, ...visibleIds])
    ];
  }

  clearUsers(): void {

    this.selectedUserId = null;
    this.selectedUserIds = [];
  }

  toggleRole(roleId: string): void {

    if (this.selectedRoleIds.includes(roleId)) {

      this.selectedRoleIds =
        this.selectedRoleIds.filter(id => id !== roleId);

    } else {

      this.selectedRoleIds = [
        ...this.selectedRoleIds,
        roleId
      ];
    }
  }

  isRoleSelected(roleId: string): boolean {

    return this.selectedRoleIds.includes(roleId);
  }

  selectAllRoles(): void {

    const visibleIds = this.filteredRoles.map(role => role.id);

    this.selectedRoleIds = [
      ...new Set([...this.selectedRoleIds, ...visibleIds])
    ];
  }

  clearRoles(): void {

    this.selectedRoleIds = [];
  }

  viewAssignedRoles(): void {

    this.router.navigate(['/admin/master/assigned-roles']);

  }

  submitAssignment(): void {

    const userIds = this.mode === 'single'
      ? (this.selectedUserId ? [this.selectedUserId] : [])
      : this.selectedUserIds;

    if (userIds.length === 0) {
      alert('Please select at least one user.');
      return;
    }

    if (this.selectedRoleIds.length === 0) {
      alert('Please select at least one role.');
      return;
    }

    const payload: RoleAssignmentPayload = {

      mode: this.mode,

      assignments: userIds.map(userId => ({
        userId,
        roleIds: [...this.selectedRoleIds]
      }))
    };

    this.saveAssignment.emit(payload);
  }

  resetForm(): void {

    this.selectedUserId = null;
    this.selectedUserIds = [];
    this.selectedRoleIds = [];

    this.userSearch = '';
    this.roleSearch = '';
  }

}
