
import { Component } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AvatarModule } from 'primeng/avatar';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, AvatarModule, InputTextModule],
  styleUrl: './admin-layout.css',
  templateUrl: './admin-layout.html',
})
export class AdminLayout {

  sidebarOpen = true;

  menuItems = [
    { label: 'Dashboard', icon: 'pi pi-home', route: '/admin/dashboard' },
    { label: 'Inspections', icon: 'pi pi-clipboard', route: '/admin/inspections' },
    { label: 'Schools', icon: 'pi pi-building', route: '/admin/schools' },
    { label: 'Districts', icon: 'pi pi-map', route: '/admin/districts' },
    { label: 'Reports', icon: 'pi pi-chart-bar', route: '/admin/reports' }
  ];

  managementItems = [
    { label: 'Users', icon: 'pi pi-users', route: '/admin/users' },
    { label: 'Settings', icon: 'pi pi-cog', route: '/admin/settings' },
    { label: 'Help & Support', icon: 'pi pi-question-circle', route: '/admin/help' },
    { label: 'Logout', icon: 'pi pi-sign-out', route: '/login' }
  ];

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }
}
