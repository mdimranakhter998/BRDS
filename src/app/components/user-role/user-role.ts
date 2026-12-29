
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

interface UserOption {
  id: string;
  userId: string;
  name: string;
  email?: string;
  deptId: string;
}

interface PostingRole {
  roleId: string;
  roleName: string;
}

interface UserPosting {
  userPostingId: string;
  userId: string;
  designation: string;
  districtCode: string;
  districtName: string;
  blockCode: string;
  blockName: string;
  panchayatCode: string;
  panchayatName: string;
  isPrimaryPosting: string;
  isActive: string;
  roles: PostingRole[];
}

interface RoleOption {
  id: string;
  name: string;
  deptId: string;
  roleRank: number;
}

@Component({
  selector: 'app-user-role',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-role.html',
  styleUrl: './user-role.css'
})
export class UserRole implements OnInit {

  private masterService = inject(MasterService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  saving = false;
  usersLoading = false;
  postingsLoading = false;
  rolesLoading = false;

  users: UserOption[] = [];
  postings: UserPosting[] = [];
  roles: RoleOption[] = [];

  selectedUserId = '';
  selectedPostingId = '';
  selectedRoleIds: string[] = [];

  userSearch = '';
  postingSearch = '';
  roleSearch = '';

  selectedUserDetails: any = null;

  get canAssignRoles(): boolean {
    return this.auth.hasPermission('USER_ROLE');
  }

  ngOnInit(): void {
    this.loadUsers();
    this.loadRoles();
  }

  private normalizeId(value: any): string {
    return String(value ?? '').trim();
  }

  private responseData(response: any): any[] {
    let data = response?.data ?? response?.Data ?? response;

    if (!Array.isArray(data)) {
      data = data?.data ?? data?.Data ?? [];
    }

    return Array.isArray(data) ? data : [];
  }

  private getBrowserType(): string {
    const userAgent = navigator.userAgent;

    if (/Edg\//i.test(userAgent)) return 'Edge';
    if (/OPR\//i.test(userAgent)) return 'Opera';
    if (/Firefox\//i.test(userAgent)) return 'Firefox';
    if (/Chrome\//i.test(userAgent)) return 'Chrome';
    if (/Safari\//i.test(userAgent)) return 'Safari';

    return 'Unknown';
  }

  // Load unique users

  loadUsers(): void {
    this.usersLoading = true;

    this.masterService.getUsers().subscribe({
      next: response => {

        const data = this.responseData(response);

        const uniqueUsers = new Map<string, UserOption>();

        data.forEach((item: any) => {

          const userId = this.normalizeId(
            item.userRecordId
          );

          const loginId = this.normalizeId(
            item.userId
          );

          const userName = String(
            item.userName ?? ''
          ).trim();

          if (!userId || !userName) return;

          if (!uniqueUsers.has(userId)) {

            uniqueUsers.set(userId, {
              id: userId,
              userId: loginId,
              name: userName,
              email: item.email ?? '',
              deptId: this.normalizeId(
                item.deptId ?? this.auth.deptId
              )
            });

          }
        });

        this.users = Array.from(
          uniqueUsers.values()
        );

        this.usersLoading = false;
        this.cdr.detectChanges();
      },

      error: error => {

        console.error('GetUsers Error:', error);

        this.users = [];
        this.usersLoading = false;

        this.cdr.detectChanges();

        Swal.fire(
          'Error',
          'Unable to load users.',
          'error'
        );
      }
    });
  }

  // Load all role master records

  loadRoles(): void {

    this.rolesLoading = true;

    this.masterService.getRoles().subscribe({
      next: response => {

        const data = this.responseData(response);

        this.roles = data.map((item: any) => ({

          id: this.normalizeId(
            item.roleId ??
            item.RoleId ??
            item.id ??
            item.Id
          ),

          name: String(
            item.roleName ??
            item.RoleName ??
            item.name ??
            item.Name ??
            ''
          ).trim(),

          deptId: this.normalizeId(
            item.deptId ??
            item.DeptId
          ),

          roleRank: Number(
            item.roleRank ??
            item.RoleRank ??
            0
          )

        })).filter((role: RoleOption) =>
          role.id && role.name
        );

        this.rolesLoading = false;
        this.cdr.detectChanges();
      },

      error: error => {

        console.error('GetRoles Error:', error);

        this.roles = [];
        this.rolesLoading = false;

        this.cdr.detectChanges();

        Swal.fire(
          'Error',
          'Unable to load roles.',
          'error'
        );
      }
    });
  }

  // User selection

  onUserChange(userId: string): void {

    this.selectedUserId = this.normalizeId(userId);

    this.selectedUserDetails =
      this.users.find(user =>
        user.id === this.selectedUserId
      ) ?? null;

    this.postings = [];
    this.selectedPostingId = '';
    this.selectedRoleIds = [];

    this.postingSearch = '';
    this.roleSearch = '';

    if (
      !this.selectedUserId ||
      !this.selectedUserDetails
    ) {
      this.cdr.detectChanges();
      return;
    }

    const deptId = this.normalizeId(
      this.selectedUserDetails.deptId ||
      this.auth.deptId
    );

    if (!deptId) {

      Swal.fire(
        'Missing Department',
        'Department ID is not available for this user.',
        'warning'
      );

      return;
    }

    this.loadUserPostings(
      deptId,
      this.selectedUserId
    );
  }

  // Load user postings

  private loadUserPostings(
    deptId: string,
    userId: string
  ): void {

    this.postingsLoading = true;

    this.masterService.getUserProfilePosting(
      deptId,
      userId
    ).subscribe({

      next: response => {

        const data = this.responseData(response);

        const userData = data.find((item: any) =>
          this.normalizeId(
            item.UserId ?? item.userId
          ) === userId
        ) ?? data[0];

        this.selectedUserDetails = {
          ...this.selectedUserDetails,
          ...(userData ?? {})
        };

        const postingList =
          userData?.UserPostings ??
          userData?.userPostings ??
          [];

        this.postings = Array.isArray(postingList)

          ? postingList.map((item: any) => ({

              userPostingId: this.normalizeId(
                item.UserPostingId ??
                item.userPostingId
              ),

              userId: this.normalizeId(
                item.UserId ??
                item.userId ??
                userId
              ),

              designation: String(
                item.Designation ??
                item.designation ??
                '-'
              ),

              districtCode: this.normalizeId(
                item.DistrictCode ??
                item.districtCode
              ),

              districtName: String(
                item.DistrictName ??
                item.districtName ??
                ''
              ),

              blockCode: this.normalizeId(
                item.BlockCode ??
                item.blockCode
              ),

              blockName: String(
                item.BlockName ??
                item.blockName ??
                ''
              ),

              panchayatCode: this.normalizeId(
                item.PanchayatCode ??
                item.panchayatCode
              ),

              panchayatName: String(
                item.PanchayatName ??
                item.panchayatName ??
                ''
              ),

              isPrimaryPosting: String(
                item.IsPrimaryPosting ??
                item.isPrimaryPosting ??
                'N'
              ).toUpperCase(),

              isActive: String(
                item.IsActive ??
                item.isActive ??
                'Y'
              ).toUpperCase(),

              roles: this.normalizePostingRoles(
                item.Roles ??
                item.roles
              )

            })).filter((posting: UserPosting) =>
              posting.userPostingId &&
              posting.isActive !== 'N'
            )

          : [];

        this.selectedPostingId = '';
        this.selectedRoleIds = [];

        this.postingsLoading = false;
        this.cdr.detectChanges();
      },

      error: error => {

        console.error(
          'GetProfilePosting Error:',
          error
        );

        this.postings = [];
        this.selectedPostingId = '';
        this.selectedRoleIds = [];

        this.postingsLoading = false;

        this.cdr.detectChanges();

        Swal.fire(
          'Error',
          'Unable to fetch user posting details.',
          'error'
        );
      }
    });
  }

  private normalizePostingRoles(
    roles: any
  ): PostingRole[] {

    if (!Array.isArray(roles)) return [];

    return roles.map((item: any) => ({

      roleId: this.normalizeId(
        item.RoleId ??
        item.roleId
      ),

      roleName: String(
        item.RoleName ??
        item.roleName ??
        ''
      )

    })).filter((role: PostingRole) =>
      role.roleId
    );
  }

  // Determine posting level

  private getPostingLevel(
    posting: UserPosting
  ): string {

    if (
      posting.panchayatCode &&
      posting.panchayatCode !== '0'
    ) {
      return 'Panchayat';
    }

    if (
      posting.blockCode &&
      posting.blockCode !== '0'
    ) {
      return 'Block';
    }

    if (
      posting.districtCode &&
      posting.districtCode !== '0'
    ) {
      return 'District';
    }

    return 'State';
  }

  // Load roles for selected posting

  get filteredRoles(): RoleOption[] {

    const posting = this.selectedPosting;

    if (!posting) return [];

    const level = this.getPostingLevel(posting);

    const prefixMap: Record<string, string> = {
      State: 'STA_',
      District: 'DST_',
      Block: 'BLK_',
      Panchayat: 'Panchayat_'
    };

    const allowedPrefix = prefixMap[level];

    const search = this.roleSearch
      .trim()
      .toLowerCase();

    return this.roles.filter(role => {

      const matchesLevel =
        role.name.startsWith(allowedPrefix);

      const matchesDepartment =
        !role.deptId ||
        role.deptId === this.selectedUser?.deptId;

      const matchesSearch =
        !search ||
        role.name.toLowerCase().includes(search) ||
        role.id.toLowerCase().includes(search);

      return (
        matchesLevel &&
        matchesDepartment &&
        matchesSearch
      );
    });
  }

  // Selected user

  get selectedUser(): UserOption | undefined {

    return this.users.find(user =>
      user.id === this.selectedUserId
    );
  }

  // Selected posting

  get selectedPosting(): UserPosting | undefined {

    return this.postings.find(posting =>
      posting.userPostingId === this.selectedPostingId
    );
  }

  // Assigned role IDs from flat API response

  private extractAssignedRoleIds(
    response: any
  ): string[] {

    const data = this.responseData(response);

    const selectedPostingId = this.selectedPostingId;

    return [
      ...new Set(

        data
          .filter((item: any) =>
            this.normalizeId(
              item.userPostingId ??
              item.UserPostingId
            ) === selectedPostingId
          )

          .map((item: any) =>
            this.normalizeId(
              item.roleId ??
              item.RoleId
            )
          )

          .filter((id: string) => id !== '')

      )
    ];
  }

  // Posting selection

  onPostingChange(postingId: string): void {

    this.selectedPostingId = this.normalizeId(
      postingId
    );

    this.selectedRoleIds = [];
    this.roleSearch = '';

    if (
      !this.selectedPostingId ||
      !this.selectedUserId
    ) {
      this.cdr.detectChanges();
      return;
    }

    this.rolesLoading = true;

    const requestedPostingId =
      this.selectedPostingId;

    this.masterService.getUserAssignedRoles(
      this.selectedUserId,
      requestedPostingId
    ).subscribe({

      next: response => {

        if (
          this.selectedPostingId !== requestedPostingId
        ) {
          return;
        }

        const assignedRoleIds =
          this.extractAssignedRoleIds(response);

        const allowedRoleIds = this.roles
          .filter(role => {
            const posting = this.selectedPosting;

            if (!posting) return false;

            const level = this.getPostingLevel(posting);

            const prefixMap: Record<string, string> = {
              State: 'STA_',
              District: 'DST_',
              Block: 'BLK_',
              Panchayat: 'Panchayat_'
            };

            return role.name.startsWith(
              prefixMap[level]
            );
          })
          .map(role => role.id);

        this.selectedRoleIds =
          assignedRoleIds.filter(id =>
            allowedRoleIds.includes(id)
          );

        this.rolesLoading = false;
        this.cdr.detectChanges();
      },

      error: error => {

        console.error(
          'GetUserAssignedRoles Error:',
          error
        );

        this.selectedRoleIds = [];
        this.rolesLoading = false;

        this.cdr.detectChanges();

        Swal.fire(
          'Error',
          'Unable to load assigned roles for this posting.',
          'error'
        );
      }
    });
  }

  // Search users

  get filteredUsers(): UserOption[] {

    const search = this.userSearch
      .trim()
      .toLowerCase();

    if (!search) return this.users;

    return this.users.filter(user =>

      user.name.toLowerCase().includes(search) ||

      user.userId.toLowerCase().includes(search) ||

      user.id.toLowerCase().includes(search)

    );
  }

  // Search postings

  get filteredPostings(): UserPosting[] {

    const search = this.postingSearch
      .trim()
      .toLowerCase();

    if (!search) return this.postings;

    return this.postings.filter(posting =>

      posting.designation.toLowerCase().includes(search) ||

      posting.districtName.toLowerCase().includes(search) ||

      posting.blockName.toLowerCase().includes(search) ||

      posting.panchayatName.toLowerCase().includes(search)

    );
  }

  // Check role selected

  isRoleSelected(roleId: string): boolean {

    return this.selectedRoleIds.includes(
      this.normalizeId(roleId)
    );
  }

  // Toggle role

  toggleRole(roleId: string): void {

    const id = this.normalizeId(roleId);

    if (
      !id ||
      !this.selectedPostingId ||
      this.rolesLoading
    ) {
      return;
    }

    const allowedIds = this.filteredRoles.map(
      role => role.id
    );

    if (!allowedIds.includes(id)) return;

    this.selectedRoleIds =
      this.selectedRoleIds.includes(id)

        ? this.selectedRoleIds.filter(
            x => x !== id
          )

        : [
            ...this.selectedRoleIds,
            id
          ];
  }

  // Select all roles

  selectAllRoles(): void {

    if (
      !this.selectedPostingId ||
      this.rolesLoading
    ) {
      return;
    }

    const ids = this.filteredRoles.map(
      role => role.id
    );

    const allSelected =
      ids.length > 0 &&
      ids.every(id =>
        this.selectedRoleIds.includes(id)
      );

    this.selectedRoleIds = allSelected

      ? this.selectedRoleIds.filter(
          id => !ids.includes(id)
        )

      : [
          ...new Set([
            ...this.selectedRoleIds,
            ...ids
          ])
        ];
  }

  // Selected roles

  get selectedRoles(): RoleOption[] {

    return this.roles.filter(role =>
      this.selectedRoleIds.includes(role.id)
    );
  }

  get totalAssignments(): number {
    return this.selectedRoleIds.length;
  }

  // Reset

  resetSelection(): void {

    this.selectedUserId = '';
    this.selectedPostingId = '';
    this.selectedRoleIds = [];

    this.selectedUserDetails = null;
    this.postings = [];

    this.userSearch = '';
    this.postingSearch = '';
    this.roleSearch = '';

    this.cdr.detectChanges();
  }

  // Save role assignment

  submitAssignment(): void {

    if (!this.canAssignRoles) return;

    if (!this.selectedUserId) {

      Swal.fire(
        'Required',
        'Please select a user.',
        'warning'
      );

      return;
    }

    if (
      !this.selectedPostingId ||
      !this.selectedPosting
    ) {

      Swal.fire(
        'Required',
        'Please select a posting.',
        'warning'
      );

      return;
    }

    if (this.rolesLoading) {

      Swal.fire(
        'Please wait',
        'Posting roles are still loading.',
        'info'
      );

      return;
    }

    if (this.saving) return;

    const userId = Number(
      this.selectedUserId
    );

    const userPostingId = Number(
      this.selectedPostingId
    );

    const roleIds = this.selectedRoleIds.map(
      id => Number(id)
    );

    const allowedRoleIds = this.filteredRoles.map(
      role => Number(role.id)
    );

    if (
      !Number.isSafeInteger(userId) ||
      userId <= 0
    ) {

      Swal.fire(
        'Invalid User',
        'Invalid user ID.',
        'error'
      );

      return;
    }

    if (
      !Number.isSafeInteger(userPostingId) ||
      userPostingId <= 0
    ) {

      Swal.fire(
        'Invalid Posting',
        'Invalid posting ID.',
        'error'
      );

      return;
    }

    if (
      roleIds.some(id =>
        !Number.isSafeInteger(id) || id <= 0
      )
    ) {

      Swal.fire(
        'Invalid Role',
        'One or more role IDs are invalid.',
        'error'
      );

      return;
    }

    if (
      roleIds.some(id =>
        !allowedRoleIds.includes(id)
      )
    ) {

      Swal.fire(
        'Invalid Role',
        'Selected roles do not belong to this posting level.',
        'error'
      );

      return;
    }

    const loggedInUser = this.auth.user();

    const createdModifiedById =
      loggedInUser?.Id ??
      loggedInUser?.UserId ??
      '';

    if (!createdModifiedById) {

      Swal.fire(
        'Login Required',
        'Logged-in user information is not available.',
        'warning'
      );

      return;
    }

    const payload = {

      userIds: [userId],

      userPostingId,

      roleIds,

      createdModifiedById,

      createdModifiedAppType: 'W',

      createdModifiedBrowserType:
        this.getBrowserType()

    };

    this.saving = true;

    this.masterService.saveRoles(payload).subscribe({

      next: (response: any) => {

        this.saving = false;

        const statusCode = String(
          response?.statuscode ??
          response?.statusCode ??
          ''
        );

        const succeeded =
          response?.status === true ||
          (
            response?.status !== false &&
            statusCode === '200'
          );

        if (succeeded) {

          Swal.fire({
            icon: 'success',
            title: 'Saved!',
            text: response?.message ??
              'Posting roles saved successfully.'
          });

          this.onPostingChange(
            this.selectedPostingId
          );

        } else {

          Swal.fire(
            'Unable to Save',
            response?.message ??
              'Role assignment failed.',
            'warning'
          );
        }

        this.cdr.detectChanges();
      },

      error: error => {

        this.saving = false;

        console.error(
          'SaveRoles API Error:',
          error
        );

        Swal.fire(
          'Error',
          error?.error?.message ??
          error?.message ??
          'Unable to save posting roles.',
          'error'
        );

        this.cdr.detectChanges();
      }
    });
  }
}
