
import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

export interface AssignedRole {
  id: string;
  name: string;
}

export interface AssignedUserRecord {
  userId: string;
  userName: string;
  roles: AssignedRole[];
}

export interface RemoveRolePayload {
  userId: string;
  roleId: string;
}

@Component({
  selector: 'app-role-assignment-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './role-assignment-list.html',
  styleUrl: './role-assignment-list.css'
})
export class RoleAssignmentList {

  private router = inject(Router);

  @Input() assignedRecords: AssignedUserRecord[] = [];
  @Input() availableRoles: AssignedRole[] = [];

  @Output() removeAssignment =
    new EventEmitter<RemoveRolePayload>();

  assignedSearch = '';
  assignedRoleFilter = '';

  removeConfirmation: RemoveRolePayload | null = null;

  goBack(): void {
    this.router.navigate(['/admin/master/role-assignment']);
  }

  get filteredAssignedRecords(): AssignedUserRecord[] {

    const search = this.assignedSearch.trim().toLowerCase();

    return this.assignedRecords
      .map(record => ({
        ...record,
        roles: record.roles.filter(role =>
          !this.assignedRoleFilter ||
          role.id === this.assignedRoleFilter
        )
      }))
      .filter(record => {

        const userMatches =
          !search ||
          record.userId.toLowerCase().includes(search) ||
          record.userName.toLowerCase().includes(search);

        return userMatches && record.roles.length > 0;
      });
  }

  get totalAssignedRoles(): number {

    return this.assignedRecords.reduce(
      (total, record) => total + record.roles.length,
      0
    );
  }

  get totalAssignedUsers(): number {
    return this.assignedRecords.length;
  }

  get filteredRoleCount(): number {

    return this.filteredAssignedRecords.reduce(
      (total, record) => total + record.roles.length,
      0
    );
  }

  askRemoveRole(userId: string, roleId: string): void {

    this.removeConfirmation = {
      userId,
      roleId
    };
  }

  confirmRemoveRole(): void {

    if (!this.removeConfirmation) {
      return;
    }

    this.removeAssignment.emit({
      ...this.removeConfirmation
    });

    this.removeConfirmation = null;
  }

  cancelRemoveRole(): void {
    this.removeConfirmation = null;
  }

  getRoleName(roleId: string): string {

    return this.availableRoles.find(role =>
      role.id === roleId
    )?.name ?? roleId;
  }

}
