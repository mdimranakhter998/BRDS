
import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  effect
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { MatIconModule } from '@angular/material/icon';
import { Subject, takeUntil } from 'rxjs';
import { MasterService } from '../../services/master-service';
import { AuthService } from '../../services/auth-service';
import Swal from 'sweetalert2';

interface RoleOption {
  id: string;
  name: string;
}

interface PermissionOption {
  id: number;
  code: string;
  name: string;
  parentId: number | null;
  parentName: string;
  displayOrder: number;
}

interface ModuleGroup {
  key: string;
  code: string;
  name: string;
  displayOrder: number;
  permissions: PermissionOption[];
}

@Component({
  selector: 'app-role-permission',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NgSelectModule,
    MatIconModule
  ],
  templateUrl: './role-permission.html',
  styleUrl: './role-permission.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RolePermission implements OnInit, OnDestroy {

  private masterService = inject(MasterService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  roles: RoleOption[] = [];
  permissions: PermissionOption[] = [];
  selectedPermissionIds: number[] = [];

  selectedRoleId = '';
  permissionSearch = '';

  expandedModules = new Set<string>();

  loadingRoles = false;
  loadingPermissions = false;
  loadingAssigned = false;
  loadingMyPermissions = false;
  myPermissionsLoaded = false;
  myPermissionIds = new Set<number>();
  private lastPermissionContext = '';
  saving = false;

  rolesLoaded = false;
  permissionsLoaded = false;

  // Refresh authority when the active Role or Posting changes.
  private permissionContextEffect = effect(() => {
    const roleId = this.auth.selectedRoleId();
    const posting = this.auth.selectedPosting();
    const postingId = Number(posting?.UserPostingId ?? posting?.Id ?? 0);
    const contextKey = `${Number(roleId ?? 0)}_${postingId}`;

    if (!roleId || !postingId || postingId <= 0) {
      this.myPermissionsLoaded = false;
      this.myPermissionIds.clear();
      this.lastPermissionContext = '';
      this.cdr.markForCheck();
      return;
    }

    if (contextKey !== this.lastPermissionContext) {
      this.lastPermissionContext = contextKey;
      this.loadMyPermissions();
    }
  });

  get canEditPermissions(): boolean {
    return this.auth.hasPermission('ROLE_PERMISSION_EDIT');
  }

  canManagePermission(permission: PermissionOption): boolean {
    return this.myPermissionsLoaded &&
      this.myPermissionIds.has(permission.id);
  }

  isPermissionLocked(permission: PermissionOption): boolean {
    return !this.canManagePermission(permission);
  }

  isModuleToggleDisabled(group: ModuleGroup): boolean {
    return !this.canEditPermissions ||
      !this.myPermissionsLoaded ||
      !group.permissions.some(permission => this.canManagePermission(permission)) ||
      this.loadingAssigned ||
      this.saving;
  }

  loadMyPermissions(): void {
    this.loadingMyPermissions = true;
    this.myPermissionsLoaded = false;
    this.myPermissionIds.clear();
    this.cdr.markForCheck();

    this.masterService.getMyPermissions()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          console.log("my permsission",response)
          const data = this.responseArray(response);
          this.myPermissionIds = new Set(
            data
              .map((item: any) => Number(item.permissionId ?? item.PermissionId))
              .filter((id: number) => Number.isInteger(id) && id > 0)
          );
          this.loadingMyPermissions = false;
          this.myPermissionsLoaded = true;
          this.cdr.markForCheck();
        },
        error: (error: any) => {
          this.myPermissionIds.clear();
          this.loadingMyPermissions = false;
          this.myPermissionsLoaded = false;
          this.cdr.markForCheck();
          Swal.fire(
            'Permission Error',
            error?.message || 'Unable to load your permissions. Editing is disabled.',
            'error'
          );
        }
      });
  }

  ngOnInit(): void {
    this.loadRoles();
    this.loadPermissions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private responseArray(response: any): any[] {

    const value =
      response?.data ??
      response?.Data ??
      response?.result ??
      response?.Result ??
      response;

    return Array.isArray(value) ? value : [];
  }

  private getBrowserType(): string {
    const userAgent = navigator.userAgent;

    if (/Edg\//i.test(userAgent)) return 'Edge';
    if (/OPR\//i.test(userAgent)) return 'Opera';
    if (/SamsungBrowser\//i.test(userAgent)) return 'Samsung Internet';
    if (/Firefox\//i.test(userAgent)) return 'Firefox';
    if (/Chrome\//i.test(userAgent)) return 'Chrome';
    if (/Safari\//i.test(userAgent)) return 'Safari';

    return 'Unknown';
  }

  private toParentId(value: any): number | null {

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    const id = Number(value);

    return Number.isInteger(id) && id > 0 ? id : null;
  }

  loadRoles(): void {

    this.loadingRoles = true;
    this.cdr.markForCheck();

    this.masterService.getPRoles()
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: any) => {

          this.roles = this.responseArray(response)
            .map((item: any) => ({
              id: String(
                item.roleId ??
                item.RoleId ??
                item.id ??
                item.Id ??
                ''
              ).trim(),

              name: String(
                item.roleName ??
                item.RoleName ??
                item.name ??
                item.Name ??
                ''
              ).trim()
            }))
            .filter((role: RoleOption) =>
              role.id !== '' && role.name !== ''
            );

          this.loadingRoles = false;
          this.rolesLoaded = true;

          this.cdr.markForCheck();
        },

        error: (error: any) => {

          this.loadingRoles = false;
          this.rolesLoaded = true;

          this.cdr.markForCheck();

          Swal.fire(
            'Error',
            error?.message || 'Unable to load roles.',
            'error'
          );
        }
      });
  }

  loadPermissions(): void {

    this.loadingPermissions = true;
    this.cdr.markForCheck();

    this.masterService.getPermissions()
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: any) => {

          this.permissions = this.responseArray(response)
            .filter((item: any) => {

              const active = item.isActive ?? item.IsActive;

              return active == null ||
                ['Y', 'TRUE', '1'].includes(
                  String(active).toUpperCase()
                );
            })
            .map((item: any) => ({

              id: Number(
                item.permissionId ??
                item.PermissionId ??
                item.id ??
                item.Id
              ),

              code: String(
                item.permissionCode ??
                item.PermissionCode ??
                ''
              ).trim(),

              name: String(
                item.permissionName ??
                item.PermissionName ??
                item.name ??
                item.Name ??
                ''
              ).trim(),

              parentId: this.toParentId(
                item.parentId ?? item.ParentId
              ),

              parentName: String(
                item.parentName ??
                item.ParentName ??
                ''
              ).trim(),

              displayOrder: Number(
                item.displayOrder ??
                item.DisplayOrder ??
                0
              )
            }))
            .filter((permission: PermissionOption) =>
              Number.isInteger(permission.id) &&
              permission.id > 0 &&
              permission.code !== '' &&
              permission.name !== ''
            )
            .sort((a, b) =>
              a.displayOrder - b.displayOrder
            );

          this.loadingPermissions = false;
          this.permissionsLoaded = true;

          this.cdr.markForCheck();

          if (this.selectedRoleId) {
            this.loadAssignedPermissions();
          }
        },

        error: (error: any) => {

          this.loadingPermissions = false;
          this.permissionsLoaded = true;

          this.cdr.markForCheck();

          Swal.fire(
            'Error',
            error?.message || 'Unable to load permissions.',
            'error'
          );
        }
      });
  }

  get moduleGroups(): ModuleGroup[] {

    const modules = this.permissions
      .filter(permission => permission.parentId === null)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const children = this.permissions
      .filter(permission => permission.parentId !== null)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const search = this.permissionSearch.trim().toLowerCase();

    return modules
      .map(module => {

        let modulePermissions = children.filter(permission => {

          const parentIdMatch =
            permission.parentId === module.id;

          const parentNameMatch =
            permission.parentName.toLowerCase() ===
            module.name.toLowerCase();

          return parentIdMatch || parentNameMatch;
        });

        const moduleMatches =
          module.name.toLowerCase().includes(search) ||
          module.code.toLowerCase().includes(search);

        if (search) {

          modulePermissions = modulePermissions.filter(permission =>
            moduleMatches ||
            permission.name.toLowerCase().includes(search) ||
            permission.code.toLowerCase().includes(search)
          );

          if (!moduleMatches && modulePermissions.length === 0) {
            return null;
          }
        }

        return {
          key: String(module.id),
          code: module.code,
          name: module.name,
          displayOrder: module.displayOrder,
          permissions: modulePermissions
        };
      })
      .filter((group): group is ModuleGroup =>
        group !== null && group.permissions.length > 0
      );
  }

  get selectedRole(): RoleOption | undefined {

    return this.roles.find(
      role => role.id === this.selectedRoleId
    );
  }

  onRoleChange(roleId: string | null): void {

    this.selectedRoleId = roleId || '';
    this.selectedPermissionIds = [];
    this.permissionSearch = '';
    this.expandedModules.clear();

    if (!this.selectedRoleId || !this.permissionsLoaded) {
      this.cdr.markForCheck();
      return;
    }

    this.loadAssignedPermissions();
    this.cdr.markForCheck();
  }

  toggleExpand(key: string): void {

    if (this.expandedModules.has(key)) {
      this.expandedModules.delete(key);
    } else {
      this.expandedModules.add(key);
    }

    this.cdr.markForCheck();
  }

  isExpanded(key: string): boolean {
    return this.expandedModules.has(key);
  }

  loadAssignedPermissions(): void {

    const roleId = Number(this.selectedRoleId);

    if (
      !Number.isInteger(roleId) ||
      roleId <= 0 ||
      !this.permissionsLoaded
    ) {
      return;
    }

    this.loadingAssigned = true;
    this.selectedPermissionIds = [];

    this.cdr.markForCheck();

    this.masterService.getRolePermissions(roleId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: any) => {

          const data = this.responseArray(response);

          const validIds = new Set(
            this.permissions
              .filter(permission => permission.parentId !== null)
              .map(permission => permission.id)
          );

          this.selectedPermissionIds = [
            ...new Set(
              data
                .map((item: any) =>
                  Number(
                    item.permissionId ??
                    item.PermissionId ??
                    item.permissionID ??
                    item.PermissionID
                  )
                )
                .filter((id: number) =>
                  Number.isInteger(id) && validIds.has(id)
                )
            )
          ];

          this.loadingAssigned = false;
          this.cdr.markForCheck();
        },

        error: (error: any) => {

          this.loadingAssigned = false;
          this.selectedPermissionIds = [];

          this.cdr.markForCheck();

          Swal.fire(
            'Error',
            error?.message ||
            'Unable to load assigned permissions.',
            'error'
          );
        }
      });
  }

  isPermissionChecked(permission: PermissionOption): boolean {
    return this.selectedPermissionIds.includes(permission.id);
  }

  isModuleEnabled(group: ModuleGroup): boolean {
    const manageable = group.permissions.filter(permission =>
      this.canManagePermission(permission)
    );

    return manageable.length > 0 &&
      manageable.every(permission =>
        this.selectedPermissionIds.includes(permission.id)
      );
  }

  // Total permissions currently assigned to the selected role.
  // Includes locked permissions so existing assignments remain visible.
  getEnabledCount(group: ModuleGroup): number {
    return group.permissions.filter(permission =>
      this.selectedPermissionIds.includes(permission.id)
    ).length;
  }

  // Number of assigned permissions that the current user is allowed to manage.
  getManageableEnabledCount(group: ModuleGroup): number {
    return group.permissions.filter(permission =>
      this.canManagePermission(permission) &&
      this.selectedPermissionIds.includes(permission.id)
    ).length;
  }

  toggleModule(group: ModuleGroup, enabled: boolean): void {

    if (
      !this.canEditPermissions ||
      !this.myPermissionsLoaded ||
      this.loadingAssigned ||
      this.saving
    ) {
      return;
    }

    const ids = group.permissions
      .filter(permission => this.canManagePermission(permission))
      .map(permission => permission.id);

    if (ids.length === 0) return;

    if (enabled) {

      this.selectedPermissionIds = [
        ...new Set([
          ...this.selectedPermissionIds,
          ...ids
        ])
      ];

    } else {

      this.selectedPermissionIds =
        this.selectedPermissionIds.filter(
          id => !ids.includes(id)
        );
    }

    this.cdr.markForCheck();
  }

  togglePermission(
    permission: PermissionOption,
    enabled: boolean
  ): void {

    if (
      !this.canEditPermissions ||
      !this.canManagePermission(permission) ||
      this.loadingAssigned ||
      this.saving
    ) {
      return;
    }

    if (enabled) {

      if (!this.selectedPermissionIds.includes(permission.id)) {

        this.selectedPermissionIds = [
          ...this.selectedPermissionIds,
          permission.id
        ];
      }

    } else {

      this.selectedPermissionIds =
        this.selectedPermissionIds.filter(
          id => id !== permission.id
        );
    }

    this.cdr.markForCheck();
  }

  get selectedPermissionCount(): number {
    return this.selectedPermissionIds.length;
  }

  submitPermissions(): void {
    if (!this.canEditPermissions) {
      return;
    }


    if (!this.selectedRoleId) {

      Swal.fire(
        'Role Required',
        'Please select a role.',
        'warning'
      );

      return;
    }

    if (
      this.loadingAssigned ||
      this.loadingPermissions ||
      this.loadingMyPermissions ||
      !this.myPermissionsLoaded ||
      this.saving
    ) {
      return;
    }

    const roleId = Number(this.selectedRoleId);

    if (!Number.isInteger(roleId) || roleId <= 0) {

      Swal.fire(
        'Invalid Role',
        'Selected role is invalid.',
        'error'
      );

      return;
    }

    const permissionIds = [
      ...new Set(this.selectedPermissionIds)
    ];

    const message = permissionIds.length
      ? `Save ${permissionIds.length} permissions for ${this.selectedRole?.name}?`
      : `Remove all permissions from ${this.selectedRole?.name}?`;

    Swal.fire({
      title: 'Confirm Changes',
      text: message,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Save Changes',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#1769aa'
    }).then(result => {

      if (result.isConfirmed) {
        this.savePermissions(roleId, permissionIds);
      }
    });
  }

  private savePermissions(
    roleId: number,
    permissionIds: number[]
  ): void {

    const payload = {
      roleId,
      permissionIds,
      createdModifiedAppType: 'W',
      createdModifiedBrowserType: this.getBrowserType()
    };

    this.saving = true;
    this.cdr.markForCheck();

    this.masterService.saveRolePermissions(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({

        next: (response: any) => {
          this.saving = false;

          const responseStatus = response?.status ?? response?.Status;
          const success = typeof responseStatus === 'boolean'
            ? responseStatus
            : response?.success === true ||
              response?.Success === true ||
              response?.statuscode === '200' ||
              response?.statusCode === '200' ||
              response?.statusCode === 200;

          this.cdr.markForCheck();

          if (success) {

            Swal.fire({
              icon: 'success',
              title: 'Saved Successfully',
              text: response?.message ??
                response?.Message ??
                'Role permissions updated successfully.'
            }).then(() => {
              this.loadAssignedPermissions();
            });

          } else {

            Swal.fire(
              'Unable to Save',
              response?.message ??
                response?.Message ??
                'Permission assignment failed.',
              'warning'
            );
          }
        },

        error: (error: any) => {

      

      this.saving = false;
      this.cdr.markForCheck();

      const errorMessage =
        error?.error?.message ??
        error?.error?.Message ??
        error?.message ??
        'Unable to save role permissions.';

      Swal.fire({
        icon: 'error',
        title: 'Save Failed',
        text: errorMessage,
        confirmButtonText: 'OK'
      });

    }
      });
  }
}
