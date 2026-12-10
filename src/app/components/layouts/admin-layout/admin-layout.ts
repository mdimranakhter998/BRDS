
import { Component, OnInit, HostListener, inject } from '@angular/core';
import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive
} from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../services/auth-service';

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
    RouterLinkActive
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css'
})
export class AdminLayout implements OnInit {

  sidebarOpen = true;

  private auth = inject(AuthService);
  readonly user = this.auth.user;

  constructor(private router: Router) {}

  get initials(): string {
    return (this.user()?.UserId ?? '').slice(0, 2).toUpperCase();
  }

  logout(): void {
    this.auth.logout();
  }

  ngOnInit(): void {
    this.sidebarOpen = window.innerWidth > 768;

    this.menuItems.forEach(item => {
      item.open = this.isGroupActive(item);
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.sidebarOpen = window.innerWidth > 768;
  }

  isGroupActive(item: MenuItem): boolean {

    if (item.label === 'Master') {
      return (
        this.router.url.startsWith('/admin/users') ||
        this.router.url.startsWith('/admin/master')
      );
    }

    if (item.children?.length) {
      return item.children.some(child =>
        child.route
          ? this.router.url.startsWith(child.route)
          : false
      );
    }

    return false;
  }

  menuItems: MenuItem[] = [

    {
      label: 'Dashboard',
      icon: 'fa-solid fa-house',
      route: '/admin/dashboard'
    },

    {
      label: 'Master',
      icon: 'fa-solid fa-layer-group',
      children: [

        {
          label: 'User',
          icon: 'fa-solid fa-users',
          route: '/admin/users'
        },

        {
          label: 'Role Assignment',
          icon: 'fa-solid fa-user-tag',
          route: '/admin/master/role-assignment'
        },

        {
          label: 'Division',
          icon: 'fa-solid fa-sitemap',
          route: '/admin/master/division'
        },

        {
          label: 'District',
          icon: 'fa-solid fa-map',
          route: '/admin/master/district'
        },

        {
          label: 'Subdivision',
          icon: 'fa-solid fa-sitemap',
          route: '/admin/master/subdivision'
        },

        {
          label: 'Block',
          icon: 'fa-solid fa-cubes',
          route: '/admin/master/block'
        },

        {
          label: 'Panchayat',
          icon: 'fa-solid fa-people-roof',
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
          icon: 'fa-solid fa-clipboard-list',
          route: '/admin/master/scheme'
        },

        {
          label: 'Role',
          icon: 'fa-solid fa-user-shield',
          route: '/admin/master/role'
        },

        {
          label: 'Designation',
          icon: 'fa-solid fa-id-badge',
          route: '/admin/master/designation'
        }

      ]
    },

    {
      label: 'Task',
      icon: 'fa-solid fa-list-check',
      children: [
        {
          label: 'All Tasks',
          icon: 'fa-solid fa-list-ul',
          route: '/admin/tasks'
        }
      ]
    }

  ];

  toggleSidebar(): void {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar(): void {
    if (window.innerWidth <= 768) {
      this.sidebarOpen = false;
    }
  }

}
