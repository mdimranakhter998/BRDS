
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

  private cachedRole = '';
  private cachedMenuItems: MenuItem[] = [];

  get currentRole(): string {
    return this.user()?.Role?.Name ?? '';
  }

  get initials(): string {
    const name =
      this.user()?.Profile?.Name ||
      this.user()?.UserId ||
      'US';

    return name
      .split(' ')
      .filter((x: string) => x.length > 0)
      .slice(0, 2)
      .map((x: string) => x.charAt(0))
      .join('')
      .toUpperCase();
  }

  get menuItems(): MenuItem[] {

    const role = this.currentRole;

    if (role !== this.cachedRole) {
      this.cachedRole = role;
      this.cachedMenuItems = this.buildMenu(role);
      this.initializeMenu(this.cachedMenuItems);
    }

    return this.cachedMenuItems;
  }

  ngOnInit(): void {

    console.log('Complete Logged-in User:', this.user());
    console.log('Current Role:', this.currentRole);

    this.sidebarOpen = window.innerWidth > 768;

    this.cachedRole = '';
    this.cachedMenuItems = this.menuItems;
  }

  private buildMenu(role: string): MenuItem[] {

    const menu: MenuItem[] = [];

    // STATE ADMIN AND DISTRICT ADMIN
    if (['STA_Admin', 'DST_Admin'].includes(role)) {

      menu.push({
        label: 'Dashboard',
        icon: 'fa-solid fa-gauge-high',
        route: '/admin/dashboard'
      });
    }
    console.log('Current Role:', role);

    // DISTRICT ADMIN MENU
    if (role === 'DST_Admin') {

      menu.push({
        label: 'Task',
        icon: 'fa-solid fa-list-check',
        children: [
          {
            label: 'New Task',
            icon: 'fa-solid fa-square-plus',
            route: '/admin/tasks/new'
          },
          {
            label: 'Task List',
            icon: 'fa-solid fa-clipboard-list',
            route: '/admin/tasks'
          },
          {
            label: 'Task Report',
            icon: 'fa-solid fa-chart-column',
            route: '/admin/tasks/report'
          }
        ]
      });

      // USER MANAGEMENT
      menu.push({
        label: 'User Management',
        icon: 'fa-solid fa-users-gear',
        children: [
          {
            label: 'New User',
            icon: 'fa-solid fa-user-plus',
            route: '/admin/user/new'
          },
          {
            label: 'User List',
            icon: 'fa-solid fa-users',
            route: '/admin/user/list'
          },
          {
            label: 'User Role Assignment',
            icon: 'fa-solid fa-user-tag',
            route: '/admin/master/role-assignment'
          }
        ]
      });
    }

    // STATE ADMIN MASTER MENU
    if (role === 'STA_Admin') {

      menu.push({
        label: 'Master',
        icon: 'fa-solid fa-database',
        children: [
          {
            label: 'Division',
            icon: 'fa-solid fa-sitemap',
            route: '/admin/master/division'
          },
          {
            label: 'District',
            icon: 'fa-solid fa-map-location-dot',
            route: '/admin/master/district'
          },
          {
            label: 'Subdivision',
            icon: 'fa-solid fa-map',
            route: '/admin/master/subdivision'
          },
          {
            label: 'Block',
            icon: 'fa-solid fa-cubes-stacked',
            route: '/admin/master/block'
          },
          {
            label: 'Panchayat',
            icon: 'fa-solid fa-house-flag',
            route: '/admin/master/panchayat'
          },
          {
            label: 'Ward/Village',
            icon: 'fa-solid fa-map-pin',
            route: '/admin/master/ward'
          },
          {
            label: 'Thana',
            icon: 'fa-solid fa-building-shield',
            route: '/admin/master/thana'
          },
          {
            label: 'Scheme',
            icon: 'fa-solid fa-file-contract',
            route: '/admin/master/scheme'
          },
          {
            label: 'Role',
            icon: 'fa-solid fa-user-shield',
            children: [
              {
                label: 'New Role',
                icon: 'fa-solid fa-circle-plus',
                route: '/admin/master/role'
              },
              {
                label: 'Role List',
                icon: 'fa-solid fa-rectangle-list',
                route: '/admin/master/role-list'
              }
            ]
          },
          {
            label: 'Designation',
            icon: 'fa-solid fa-id-card-clip',
            children: [
              {
                label: 'New Designation',
                icon: 'fa-solid fa-circle-plus',
                route: '/admin/master/designation'
              },
              {
                label: 'Designation List',
                icon: 'fa-solid fa-rectangle-list',
                route: '/admin/master/designation-list'
              }
            ]
          }
        ]
      });
    }

    // REPORTS FOR BOTH ADMIN ROLES
    if (['STA_Admin', 'DST_Admin'].includes(role)) {

      menu.push({
        label: 'Reports',
        icon: 'fa-solid fa-chart-line'
      });
    }

    // PROFILE USERS
    if ([
      'STA_Profile',
      'DST_Profile',
      'BLK_Profile'
    ].includes(role)) {

      menu.push(
        {
          label: 'Profile Details',
          icon: 'fa-solid fa-user',
          route: '/admin/profile'
        },
        {
          label: 'Task',
          icon: 'fa-solid fa-clipboard-list',
          children: [
            {              
              label: 'My Tasks',
              icon: 'fa-solid fa-list-check',
              route: '/admin/my-tasks'
            }
            ]
          
        }
      );
    }

    // SETTINGS FOR ALL ROLES
    if ([
      'STA_Admin',
      'DST_Admin',
      'STA_Profile',
      'DST_Profile',
      'BLK_Profile'
    ].includes(role)) {

      menu.push({
        label: 'Settings',
        icon: 'fa-solid fa-gear'
      });
    }

    return menu;
  }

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

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }
}
