
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { MasterService } from '../../services/master-service';
import { AuthService } from '../../services/auth-service';

import Swal from 'sweetalert2';

export interface UserOption {
  userRecordId: number;
  userId: string;
  name: string;
  email?: string;
  deptId?: number;
  primaryRoleId?: number;
  stateId?: number;
  districtId?: number;
  blockId?: number;
  panchayatId?: number;
}

export interface RoleOption {
  id: string;
  name: string;
  deptId?: number;
  roleRank?: number;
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
export class RoleAssignment implements OnInit {

  private masterService = inject(MasterService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  saving = false;
  loading = false;

  users: UserOption[] = [];
  roles: RoleOption[] = [];
  assignedRoles: any[] = [];

  usersLoaded = false;
  rolesLoaded = false;
  assignedRolesLoaded = false;

  userRoleMap = new Map<string, string[]>();

  mode: 'single' | 'multiple' = 'single';

  userSearch = '';
  roleSearch = '';

  selectedUserIds: string[] = [];
  selectedRoleIds: string[] = [];

  ngOnInit(): void {
    this.loadUsers();
    this.loadRoles();
    this.loadAssignedRoles();
  }

  private normalizeId(value: any): string {
    return String(value ?? '').trim();
  }

  loadUsers(): void {

    this.masterService.getUsers().subscribe({

      next: (response: any) => {

        const data = response?.data ?? response?.Data ?? [];

        this.users = Array.isArray(data)
          ? data.map((item: any) => ({
              userRecordId: Number(
                item.userRecordId ?? item.UserRecordId
              ),
              userId: this.normalizeId(
                item.userId ?? item.UserId
              ),
              name:
                item.userName ??
                item.UserName ??
                '',
              email:
                item.email ??
                item.Email ??
                '',
              deptId: item.deptId ?? item.DeptId,
              primaryRoleId:
                item.primaryRoleId ?? item.PrimaryRoleId,
              stateId: item.stateId ?? item.StateId,
              districtId: item.districtId ?? item.DistrictId,
              blockId: item.blockId ?? item.BlockId,
              panchayatId:
                item.panchayatId ?? item.PanchayatId
            }))
          : [];

        this.usersLoaded = true;

        this.initializeRoleSelection();

        this.cdr.detectChanges();

        console.log('Users Loaded:', this.users);

      },

      error: (error) => {

        this.usersLoaded = true;

        console.error('Users API Error:', error);

        this.users = [];

        this.cdr.detectChanges();

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'Unable to load users.'
        });

      }

    });

  }

  loadRoles(): void {

    this.masterService.getRoles().subscribe({

      next: (response: any) => {

        const data = response?.data ?? response?.Data ?? [];

        this.roles = Array.isArray(data)
          ? data.map((item: any) => ({
              id: this.normalizeId(
                item.roleId ?? item.RoleId
              ),
              name:
                item.roleName ??
                item.RoleName ??
                '',
              deptId: item.deptId ?? item.DeptId,
              roleRank: item.roleRank ?? item.RoleRank
            }))
          : [];

        this.rolesLoaded = true;

        this.syncSelectedRoles();

        this.cdr.detectChanges();

        console.log('Roles Loaded:', this.roles);

      },

      error: (error) => {

        this.rolesLoaded = true;

        console.error('Roles API Error:', error);

        this.roles = [];

        this.cdr.detectChanges();

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'Unable to load roles.'
        });

      }

    });

  }

  loadAssignedRoles(): void {

    this.loading = true;

    this.masterService.getAssignedRoles().subscribe({

      next: (response: any) => {

        this.loading = false;

        const data = response?.data ?? response?.Data ?? [];

        this.assignedRoles = Array.isArray(data)
          ? data
          : [];

        this.assignedRolesLoaded = true;

        this.buildUserRoleMap();

        this.initializeRoleSelection();

        this.cdr.detectChanges();

        console.log(
          'Assigned Roles Response:',
          this.assignedRoles
        );

        console.log(
          'User Role Map:',
          Array.from(this.userRoleMap.entries())
        );

      },

      error: (error) => {

        this.loading = false;
        this.assignedRolesLoaded = true;

        console.error('Assigned Roles API Error:', error);

        this.assignedRoles = [];
        this.userRoleMap.clear();

        this.cdr.detectChanges();

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'Unable to load assigned roles.'
        });

      }

    });

  }

  buildUserRoleMap(): void {

    this.userRoleMap.clear();

    this.assignedRoles.forEach((item: any) => {

      const userId = this.normalizeId(
        item.userId ?? item.UserId
      );

      const roleId = this.normalizeId(
        item.roleId ?? item.RoleId
      );

      if (!userId || !roleId) {
        return;
      }

      if (!this.userRoleMap.has(userId)) {
        this.userRoleMap.set(userId, []);
      }

      const existingRoles = this.userRoleMap.get(userId)!;

      if (!existingRoles.includes(roleId)) {
        existingRoles.push(roleId);
      }

    });

  }

  initializeRoleSelection(): void {

    if (!this.usersLoaded || !this.assignedRolesLoaded) {
      return;
    }

    if (this.users.length === 0) {
      return;
    }

    if (this.selectedUserIds.length === 0) {

      const firstAssignedUser = this.assignedRoles.find(
        (item: any) => {

          const userId = this.normalizeId(
            item.userId ?? item.UserId
          );

          return userId &&
            this.users.some(user => user.userId === userId);

        }
      );

      if (firstAssignedUser) {

        const userId = this.normalizeId(
          firstAssignedUser.userId ??
          firstAssignedUser.UserId
        );

        this.selectedUserIds = [userId];

      }

    }

    this.syncSelectedRoles();

  }

  get filteredUsers(): UserOption[] {

    const search = this.userSearch.trim().toLowerCase();

    if (!search) {
      return this.users;
    }

    return this.users.filter(user =>
      user.userId.toLowerCase().includes(search) ||
      user.name.toLowerCase().includes(search)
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

    return this.users.filter(user =>
      this.selectedUserIds.includes(user.userId)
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

    this.selectedUserIds = [];
    this.selectedRoleIds = [];

  }

  isUserSelected(userId: string): boolean {

    return this.selectedUserIds.includes(userId);

  }

  toggleUser(userId: string): void {

    if (this.mode === 'single') {

      this.selectedUserIds = [userId];

    } else {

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

    this.syncSelectedRoles();

  }

  selectAllUsers(): void {

    if (this.mode === 'single') {
      return;
    }

    const filteredIds =
      this.filteredUsers.map(user => user.userId);

    const allSelected =
      filteredIds.length > 0 &&
      filteredIds.every(id =>
        this.selectedUserIds.includes(id)
      );

    if (allSelected) {

      this.selectedUserIds =
        this.selectedUserIds.filter(
          id => !filteredIds.includes(id)
        );

    } else {

      this.selectedUserIds = [
        ...new Set([
          ...this.selectedUserIds,
          ...filteredIds
        ])
      ];

    }

    this.syncSelectedRoles();

  }

  isRoleSelected(roleId: string): boolean {

    return this.selectedRoleIds.includes(
      this.normalizeId(roleId)
    );

  }

  toggleRole(roleId: string): void {

    roleId = this.normalizeId(roleId);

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

  selectAllRoles(): void {

    const filteredIds =
      this.filteredRoles.map(role => role.id);

    const allSelected =
      filteredIds.length > 0 &&
      filteredIds.every(id =>
        this.selectedRoleIds.includes(id)
      );

    if (allSelected) {

      this.selectedRoleIds =
        this.selectedRoleIds.filter(
          id => !filteredIds.includes(id)
        );

    } else {

      this.selectedRoleIds = [
        ...new Set([
          ...this.selectedRoleIds,
          ...filteredIds
        ])
      ];

    }

  }

  syncSelectedRoles(): void {

    const selectedUsers = this.selectedUsers;

    if (selectedUsers.length === 0) {

      this.selectedRoleIds = [];
      return;

    }

    const userRoleLists = selectedUsers.map(user =>
      this.userRoleMap.get(
        this.normalizeId(user.userId)
      ) ?? []
    );

    this.selectedRoleIds = userRoleLists[0].filter(roleId =>
      userRoleLists.every(roles =>
        roles.includes(roleId)
      )
    );

    this.cdr.detectChanges();

  }

  submitAssignment(): void {

    if (
      this.selectedUserIds.length === 0 ||
      this.selectedRoleIds.length === 0
    ) {

      Swal.fire({
        icon: 'warning',
        title: 'Required!',
        text: 'Please select at least one user and one role.'
      });

      return;

    }

    if (this.saving) {
      return;
    }

    const userIds = this.selectedUsers
      .map(user => Number(user.userRecordId))
      .filter(id => Number.isInteger(id) && id > 0);

    const roleIds = this.selectedRoleIds
      .map(id => Number(id))
      .filter(id => Number.isInteger(id) && id > 0);

    if (
      userIds.length !== this.selectedUsers.length ||
      roleIds.length !== this.selectedRoleIds.length
    ) {

      Swal.fire({
        icon: 'error',
        title: 'Invalid Selection',
        text: 'Valid User IDs or Role IDs were not found.'
      });

      return;

    }

    const loggedInUser: any = this.auth.user();

    const payload = {

      userIds: this.auth.encrypt(
        JSON.stringify(userIds)
      ),

      roleIds: this.auth.encrypt(
        JSON.stringify(roleIds)
      ),

      Created_Modified_ById: String(
        loggedInUser?.Id ?? ''
      ),

      Created_Modified_AppType: 'W',

      Created_Modified_BrowserType: 'crome'

    };

    console.log('Save Roles Payload:', payload);

    this.saving = true;

    this.masterService.saveRoles(payload).subscribe({

      next: (response: any) => {

        this.saving = false;

        console.log('Save Roles Response:', response);

        if (response?.status === true) {

          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: response.message ||
              'Roles saved successfully.',
            confirmButtonText: 'OK'
          }).then(() => {

            this.loadAssignedRoles();

          });

        } else {

          Swal.fire({
            icon: 'warning',
            title: 'Unable to Save',
            text: response?.message ||
              'Role assignment failed.'
          });

        }

      },

      error: (error: any) => {

        this.saving = false;

        console.error('Save Roles API Error:', error);

        Swal.fire({
          icon: 'error',
          title: 'Error!',
          text:
            error?.error?.message ||
            error?.message ||
            'Something went wrong while saving roles.'
        });

      }

    });

  }

}
