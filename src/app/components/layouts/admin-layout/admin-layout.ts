
import {
  Component,
  OnInit,
  HostListener,
  inject
} from '@angular/core';

import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive
} from '@angular/router';

import { CommonModule } from '@angular/common';
import { AuthService } from '../../../services/auth-service';
import { AccessibilityWidgetComponent } from '../../../pages/public/accessibility-widget/accessibility-widget.component';

interface MenuItem {
  label: string;
  icon: string;
  route?: string;
  children?: MenuItem[];
  open?: boolean;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    AccessibilityWidgetComponent
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout implements OnInit {

  private auth = inject(AuthService);
  private router = inject(Router);

  readonly user = this.auth.user;

  sidebarOpen = true;

  private cachedAccessKey = '';
  private cachedMenuItems: MenuItem[] = [];

  // ==============================
  // USER DETAILS
  // ==============================


get currentRole(): string {

  const user = this.user();

  // First get selected role from current session
  const roleName = user?.Role?.Name;

  if (roleName) {
    return roleName;
  }

  // Fallback: Find role using selected RoleId and PostingId
  const roleId = this.auth.selectedRoleId();

  const postingId = Number(
    this.currentPosting?.UserPostingId ??
    this.currentPosting?.Id
  );

  const role = user?.RolesPermissions?.find(
    (item: any) =>
      Number(item.RoleId) === Number(roleId) &&
      Number(item.UserPostingId) === postingId
  );

  return role?.RoleName ?? 'Not Assigned';
}


  get displayName(): string {
    const user = this.user();

    return user?.Name ||
      user?.Profile?.Name ||
      user?.UserName ||
      user?.Username ||
      String(user?.UserId ?? 'User');
  }

  get initials(): string {
    const name = this.displayName;

    return name
      .split(' ')
      .filter((x: string) => x.length > 0)
      .slice(0, 2)
      .map((x: string) => x.charAt(0))
      .join('')
      .toUpperCase();
  }

  // ==============================
  // POSTING DETAILS
  // ==============================

  get currentPosting(): any {
    return this.auth.currentPosting();
  }

  get currentDesignation(): string {
    const designation = this.currentPosting?.Designation;

    if (typeof designation === 'string') {
      return designation || 'Not Assigned';
    }

    return designation?.Name || 'Not Assigned';
  }

  get currentDepartment(): string {
    return this.user()?.Department?.Name || 'Not Assigned';
  }
  

  get currentDistrict(): string {
    const posting = this.currentPosting;

    if (!posting) {
      return 'Not Assigned';
    }

    const code = posting.DistrictCode;

    if (
      code !== null &&
      code !== undefined &&
      String(code).trim() !== ''
    ) {
      if (Number(code) === 0) {
        return 'All Districts';
      }
    }

    return posting.District?.Name ||
      posting.DistrictName ||
      'Not Assigned';
  }

  get currentBlock(): string {
    const posting = this.currentPosting;

    if (!posting) {
      return 'Not Assigned';
    }

    const code = posting.BlockCode ?? posting.Block?.Id;

    if (
      code !== null &&
      code !== undefined &&
      String(code).trim() !== ''
    ) {
      if (Number(code) === 0) {
        return 'All Blocks';
      }
    }

    return posting.Block?.Name ||
      posting.BlockName ||
      'All Blocks';
  }

  get currentPanchayat(): string {
    const posting = this.currentPosting;

    if (!posting) {
      return 'Not Assigned';
    }

    const code = posting.PanchayatCode ?? posting.Panchayat?.Id;

    if (
      code !== null &&
      code !== undefined &&
      String(code).trim() !== ''
    ) {
      if (Number(code) === 0) {
        return 'All Panchayats';
      }
    }

    return posting.Panchayat?.Name || 'All Panchayats';
  }

  // ==============================
  // POSTING COUNT
  // ==============================

  get roleCount(): number { return this.user()?.RolesPermissions?.length ?? 0; }

  get postingCount(): number {
    const user = this.user();

    const postings = user?.Posting?.length
      ? user.Posting
      : user?.UserPosting ?? [];

    return postings.length;
  }

  // ==============================
  // PERMISSION BASED MENU
  // ==============================

  get menuItems(): MenuItem[] {

    const accessKey = [
      this.currentRole,
      ...this.auth.activePermissions()
        .map(permission =>
          String(permission.PermissionCode ?? '').toUpperCase()
        )
        .sort()
    ].join('|');

    if (accessKey !== this.cachedAccessKey) {

      this.cachedAccessKey = accessKey;

      this.cachedMenuItems = this.buildMenu();

      this.initializeMenu(this.cachedMenuItems);
    }

    return this.cachedMenuItems;
  }

  ngOnInit(): void {

    this.sidebarOpen = window.innerWidth > 768;

    this.cachedAccessKey = '';

    this.cachedMenuItems = this.menuItems;
  }

  private buildMenu(): MenuItem[] {

    const menu: MenuItem[] = [
      {
        label: 'Dashboard',
        icon: 'fa-solid fa-gauge-high',
        route: '/admin/dashboard'
      }
    ];

    const permissions = new Set(
      this.auth.activePermissions()
        .map(permission =>
          String(permission.PermissionCode ?? '')
            .trim()
            .toUpperCase()
        )
    );

    const hasPermission = (...codes: string[]): boolean =>
      codes.some(code => permissions.has(code));

    // ==============================
    // TASK MENU
    // ==============================

    const taskItems: MenuItem[] = [];

    if (hasPermission('TASK_ADD')) {
      taskItems.push({
        label: 'New Task',
        icon: 'fa-solid fa-square-plus',
        route: '/admin/tasks/new'
      });
    }

    if (hasPermission(
      'TASK_VIEW',
      // 'TASK_EDIT',
      // 'TASK_DELETE',
      // 'TASK_DELEGATE'
    )) {
      taskItems.push({
        label: 'Task List',
        icon: 'fa-solid fa-clipboard-list',
        route: '/admin/tasks'
      });
    }

   
if (hasPermission('TASK_RESULT_VIEW')) {

  taskItems.push({
    label: 'Task Report',
    icon: 'fa-solid fa-chart-column',
    route: '/admin/tasks/report'
  });

}

    if (taskItems.length) {
      menu.push({
        label: 'Task',
        icon: 'fa-solid fa-list-check',
        children: taskItems
      });
    }

    // ==============================
    // USER MANAGEMENT
    // ==============================

    const userItems: MenuItem[] = [];

    if (hasPermission('USER_ADD')) {
      userItems.push({
        label: 'New User',
        icon: 'fa-solid fa-user-plus',
        route: '/admin/user/new'
      });
    }

    if (hasPermission(
      'USER_VIEW',
      'USER_EDIT',
      'USER_DELETE',
      'USER_POSTING'
    )) {
      userItems.push({
        label: 'User List',
        icon: 'fa-solid fa-users',
        route: '/admin/user/list'
      });
    }

    if (hasPermission('USER_ROLE')) {
      userItems.push({
        label: 'User Role Assignment',
        icon: 'fa-solid fa-user-tag',
        route: '/admin/master/role-assignment'
      });
    }

    if (hasPermission('ROLE_PERMISSION_EDIT')) {
      userItems.push({
        label: 'Role Permissions',
        icon: 'fa-solid fa-user-shield',
        route: '/admin/role-permission'
      });
    }

    if (userItems.length) {
      menu.push({
        label: 'User Management',
        icon: 'fa-solid fa-users-gear',
        children: userItems
      });
    }

    // ==============================
    // MASTER MENU
    // ==============================

    const masterDefinitions: Array<
      MenuItem & { permissionCode: string }
    > = [

      {
        label: 'Division',
        icon: 'fa-solid fa-sitemap',
        route: '/admin/master/division',
        permissionCode: 'DIVISION_VIEW'
      },
      {
        label: 'District',
        icon: 'fa-solid fa-map-location-dot',
        route: '/admin/master/district',
        permissionCode: 'DISTRICT_VIEW'
      },
      {
        label: 'Subdivision',
        icon: 'fa-solid fa-map',
        route: '/admin/master/subdivision',
        permissionCode: 'SUBDIVISION_VIEW'
      },
      {
        label: 'Block',
        icon: 'fa-solid fa-cubes-stacked',
        route: '/admin/master/block',
        permissionCode: 'BLOCK_VIEW'
      },
      {
        label: 'Panchayat',
        icon: 'fa-solid fa-house-flag',
        route: '/admin/master/panchayat',
        permissionCode: 'PANCHAYAT_VIEW'
      },
      {
        label: 'Ward/Village',
        icon: 'fa-solid fa-map-pin',
        route: '/admin/master/ward',
        permissionCode: 'WARD_VIEW'
      },
      {
        label: 'Thana',
        icon: 'fa-solid fa-building-shield',
        route: '/admin/master/thana',
        permissionCode: 'THANA_VIEW'
      }
    ];

    const masterItems: MenuItem[] = masterDefinitions
      .filter(item => hasPermission(item.permissionCode))
      .map(({ permissionCode: _permissionCode, ...item }) => item);

    if (hasPermission(
      'ROLE_LIST',
      'ROLE_ADD',
      'ROLE_EDIT',
      'ROLE_DELETE'
    )) {
      masterItems.push({
        label: 'Role',
        icon: 'fa-solid fa-user-shield',
        route: '/admin/master/role-list'
      });
    }

    if (hasPermission(
      'DESIGNATION_VIEW',
      'DESIGNATION_ADD',
      'DESIGNATION_EDIT',
      'DESIGNATION_DELETE'
    )) {
      masterItems.push({
        label: 'Designation',
        icon: 'fa-solid fa-id-card-clip',
        route: '/admin/master/designation-list'
      });
    }

    if (masterItems.length) {
      menu.push({
        label: 'Master',
        icon: 'fa-solid fa-database',
        children: masterItems
      });
    }

    // ==============================
    // PROFILE DETAILS
    // ==============================

    const role = this.currentRole;

    if (role.endsWith('_Profile')) {
      menu.push({
        label: 'Profile Details',
        icon: 'fa-solid fa-user',
        route: '/admin/profile'
      });
    }

    // ==============================
    // MY TASKS
    // ==============================

    if (hasPermission('MY_TASK_VIEW', 'TASK_DELEGATE_VIEW')) {
      menu.push({
        label: 'My Tasks',
        icon: 'fa-solid fa-list-check',
        route: '/admin/my-tasks'
      });
    }

    // ==============================
    // SETTINGS
    // ==============================

    if (permissions.size > 0) {
      menu.push({
        label: 'Settings',
        icon: 'fa-solid fa-gear'
      });
    }

    return menu;
  }

  // ==============================
  // MENU INITIALIZATION
  // ==============================

  initializeMenu(items: MenuItem[]): void {

    items.forEach(item => {

      if (item.children?.length) {

        item.open = this.isGroupActive(item);

        this.initializeMenu(item.children);
      }
    });
  }

  isGroupActive(item: MenuItem): boolean {

    if (item.route) {

      return this.router.isActive(item.route, {
        paths: 'subset',
        queryParams: 'ignored',
        fragment: 'ignored',
        matrixParams: 'ignored'
      });
    }

    return item.children?.some(child =>
      this.isGroupActive(child)
    ) ?? false;
  }

  toggleMenu(item: MenuItem): void {
    item.open = !item.open;
  }

  // ==============================
  // SIDEBAR
  // ==============================

  @HostListener('window:resize')
  onResize(): void {
    this.sidebarOpen = window.innerWidth > 768;
  }

  toggleSidebar(): void {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar(): void {

    if (window.innerWidth <= 768) {
      this.sidebarOpen = false;
    }
  }

  onMenuItemClick(item: MenuItem): void {

    this.closeSidebar();

    if (item.label === 'Settings') {
      document.getElementById('accessibility-btn')?.click();
    }
  }

  // ==============================
  // LOGOUT
  // ==============================

  logout(): void {

    this.auth.logout();

    this.router.navigate(['/']);
  }

  // ==============================
  // SWITCH POSTING
  // ==============================

  switchPosting(): void {

    void this.router.navigate(['/select-posting']);
  }
}
