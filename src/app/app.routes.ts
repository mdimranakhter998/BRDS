
import { Routes } from '@angular/router';
import { AdminLayout } from './components/layouts/admin-layout/admin-layout';

export const routes: Routes = [

  {
    path: 'admin',
    component: AdminLayout,
    children: [

      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/district/dashboard/dashboard')
            .then(m => m.Dashboard)
      },

      {
        path: 'users',
        loadComponent: () =>
          import('./components/user/user')
            .then(m => m.User)
      },

      {
        path: 'assign-role/:id',
        loadComponent: () =>
          import('./components/assign-role/assign-role')
            .then(m => m.AssignRole)
      },

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }

    ]
  },

  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },

  {
    path: '**',
    redirectTo: 'login'
  }

];
