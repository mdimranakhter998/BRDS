
import { Routes } from '@angular/router';
import { AdminLayout } from './components/layouts/admin-layout/admin-layout';
import { authGuard, guestGuard } from './core/auth/auth-guard';

export const routes: Routes = [

  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/login/login')
        .then(m => m.Login)
  },

  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/forgot-password/forgot-password')
        .then(m => m.ForgotPassword)
  },

  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [authGuard],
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
  path: 'user-posting',
  loadComponent: () =>
    import('./components/user-posting/user-posting')
      .then(m => m.UserPosting)
},

      {
        path: 'master',
        children: [

          {
            path: 'division',
            loadComponent: () =>
              import('./pages/master/division-list/division-list')
                .then(m => m.DivisionList)
          },

          {
            path: 'district',
            loadComponent: () =>
              import('./pages/master/district-list/district-list')
                .then(m => m.DistrictList)
          },

          {
            path: 'subdivision',
            loadComponent: () =>
              import('./pages/master/subdivision-list/subdivision-list')
                .then(m => m.SubdivisionList)
          },

          {
            path: 'block',
            loadComponent: () =>
              import('./pages/master/block-list/block-list')
                .then(m => m.BlockList)
          },

          {
            path: 'panchayat',
            loadComponent: () =>
              import('./pages/master/panchayat-list/panchayat-list')
                .then(m => m.PanchayatList)
          },

          {
            path: 'ward',
            loadComponent: () =>
              import('./pages/master/ward-list/ward-list')
                .then(m => m.WardList)
          },

          {
            path: 'thana',
            loadComponent: () =>
              import('./pages/master/thana-list/thana-list')
                .then(m => m.ThanaList)
          },

          {
            path: 'scheme',
            loadComponent: () =>
              import('./pages/master/scheme-list/scheme-list')
                .then(m => m.SchemeList)
          },

          {
            path: 'role',
            loadComponent: () =>
              import('./pages/master/role-list/role-list')
                .then(m => m.RoleList)
          },

          {
            path: 'designation',
            loadComponent: () =>
              import('./pages/master/designation-list/designation-list')
                .then(m => m.DesignationList)
          },

          {
            path: 'role-assignment',
            loadComponent: () =>
              import('./components/role-assignment/role-assignment')
                .then(m => m.RoleAssignment)
          },
          {
            path: 'assigned-roles',
            loadComponent: () =>
              import('./components/role-assignment-list/role-assignment-list')
                .then(m => m.RoleAssignmentList)
          },
          {
            path: '',
            redirectTo: 'division',
            pathMatch: 'full'
          }

        ]
      },

      {
        path: 'tasks',
        loadComponent: () =>
          import('./pages/task/task-creation/task-creation')
            .then(m => m.TaskCreation)
      },

      {
        path: 'change-password',
        loadComponent: () =>
          import('./pages/change-password/change-password')
            .then(m => m.ChangePassword)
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
