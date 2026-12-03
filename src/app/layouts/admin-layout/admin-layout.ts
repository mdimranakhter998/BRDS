
import { Component, OnInit, HostListener } from '@angular/core';
import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive
} from '@angular/router';
import { CommonModule } from '@angular/common';

interface MenuItem {
  label: string;
  icon: string;
  route?: string;
  children?: MenuItem[];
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
  masterOpen = false;

  constructor(private router: Router) {}

  ngOnInit() {
    this.sidebarOpen = window.innerWidth > 768;

    this.masterOpen = this.isMasterActive;
  }

  @HostListener('window:resize')
  onResize() {
    this.sidebarOpen = window.innerWidth > 768;
  }

  get isMasterActive(): boolean {
    return this.router.url.startsWith('/admin/user');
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
      }
    ]
  }
];

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar() {
    if (window.innerWidth <= 768) {
      this.sidebarOpen = false;
    }
  }

  toggleMaster() {
    this.masterOpen = !this.masterOpen;
  }

}
