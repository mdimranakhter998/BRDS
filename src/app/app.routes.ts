
import { Routes } from '@angular/router';
import { AdminLayout } from './components/layouts/admin-layout/admin-layout';
import { authGuard, guestGuard } from './core/auth/auth-guard';
import { PublicLayoutComponent } from './pages/public/public-layout/public-layout.component';

export const routes: Routes = [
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
        path: 'profile',
        loadComponent: () =>
          import('./components/user-profile/user-profile')
            .then(m => m.UserProfile)
      },

      {
        path: 'task-creation',
        loadComponent: () =>
          import('./pages/task/task-creation/task-creation')
            .then(m => m.TaskCreation),
        data: { mode: 'list', scope: 'current-user' }
      },

      // USER MANAGEMENT
      {
        path: 'user',
        children: [

          {
            path: '',
            loadComponent: () =>
              import('./components/user/user')
                .then(m => m.User),
            data: { mode: 'list' }
          },

          {
            path: 'new',
            loadComponent: () =>
              import('./components/user/user')
                .then(m => m.User),
            data: { mode: 'create' }
          },

          {
            path: 'list',
            loadComponent: () =>
              import('./components/user/user')
                .then(m => m.User),
            data: { mode: 'list' }
          },

          {
            path: '',
            redirectTo: '',
            pathMatch: 'full'
          }
        ]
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
                .then(m => m.RoleList),
            data: { mode: 'create' }
          },

          {
            path: 'role-list',
            loadComponent: () =>
              import('./pages/master/role-list/role-list')
                .then(m => m.RoleList),
            data: { mode: 'list' }
          },

          {
            path: 'designation',
            loadComponent: () =>
              import('./pages/master/designation-list/designation-list')
                .then(m => m.DesignationList),
            data: { mode: 'create' }
          },

          {
            path: 'designation-list',
            loadComponent: () =>
              import('./pages/master/designation-list/designation-list')
                .then(m => m.DesignationList),
            data: { mode: 'list' }
          },

          {
            path: 'role-assignment',
            loadComponent: () =>
              import('./components/user-role/user-role')
                .then(m => m.UserRole)
          },

          {
            path: '',
            redirectTo: 'division',
            pathMatch: 'full'
          }
        ]
      },

      {
        path: 'tasks/new',
        loadComponent: () =>
          import('./pages/task/task-creation/task-creation')
            .then(m => m.TaskCreation),
        data: { mode: 'create' }
      },

      {
        path: 'tasks/report',
        loadComponent: () =>
          import('./pages/task/task-report/task-report')
            .then(m => m.TaskReport)
      },

      {
        path: 'tasks',
        loadComponent: () =>
          import('./pages/task/task-creation/task-creation')
            .then(m => m.TaskCreation),
        data: { mode: 'list' }
      },

      {
        path: 'change-password',
        loadComponent: () =>
          import('./pages/change-password/change-password')
            .then(m => m.ChangePassword)
      },
      {
          path:"role-permission",
          loadComponent: () =>
                import('./components/role-permission/role-permission')
                  .then(m => m.RolePermission)
        },
       
      {
        path: 'my-tasks',
        loadComponent: () =>
          import('./pages/task/my-task/my-task')
            .then(m => m.MyTask)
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
    component: PublicLayoutComponent,
    children: [

      {
        path: '',
        loadComponent: () =>
          import('./pages/public/features/public/home/home.component')
            .then(m => m.HomeComponent)
      },
      {
          path: 'select-posting',
          canActivate: [authGuard],
          loadComponent: () =>
            import('./components/post-selection/post-selection')
              .then(m => m.PostSelection)
        },

      {
        path: 'about',
        loadComponent: () =>
          import('./pages/public/features/public/about/about.component')
            .then(m => m.AboutComponent)
      },

      {
        path: 'resources',
        loadComponent: () =>
          import('./pages/public/features/public/guidelines/guidelines.component')
            .then(m => m.GuidelinesComponent)
      },

      {
        path: 'contact',
        loadComponent: () =>
          import('./pages/public/features/public/contact/contact.component')
            .then(m => m.ContactComponent)
      },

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
      }
    ]
  },
  
  
  {
    path: '**',
    redirectTo: ''
  }

];
