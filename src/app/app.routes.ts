
import { Routes } from '@angular/router';
import { AdminLayout } from './components/layouts/admin-layout/admin-layout';
import { authGuard, guestGuard, permissionGuard, contextGuard } from './core/auth/auth-guard';
import { PublicLayoutComponent } from './pages/public/public-layout/public-layout.component';

export const routes: Routes = [
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [authGuard, contextGuard],
    children: [

      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard')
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
        canActivate: [permissionGuard],
        data: {
          mode: 'list',
          scope: 'current-user',
          permission: ['TASK_VIEW', 'TASK_EDIT', 'TASK_DELETE', 'TASK_DELEGATE']
        }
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
            canActivate: [permissionGuard],
            data: {
              mode: 'list',
              permission: ['USER_VIEW', 'USER_EDIT', 'USER_DELETE', 'USER_POSTING']
            }
          },

          {
            path: 'new',
            loadComponent: () =>
              import('./components/user/user')
                .then(m => m.User),
            canActivate: [permissionGuard],
            data: { mode: 'create', permission: 'USER_ADD' }
          },

          {
            path: 'list',
            loadComponent: () =>
              import('./components/user/user')
                .then(m => m.User),
            canActivate: [permissionGuard],
            data: {
              mode: 'list',
              permission: ['USER_VIEW', 'USER_EDIT', 'USER_DELETE', 'USER_POSTING']
            }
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
            .then(m => m.UserPosting),
        canActivate: [permissionGuard],
        data: { permission: 'USER_POSTING' }
      },

      {
        path: 'master',
        children: [

          {
            path: 'division',
            loadComponent: () =>
              import('./pages/master/division-list/division-list')
                .then(m => m.DivisionList),
            canActivate: [permissionGuard],
            data: { permission: 'DIVISION_VIEW' }
          },

          {
            path: 'district',
            loadComponent: () =>
              import('./pages/master/district-list/district-list')
                .then(m => m.DistrictList),
            canActivate: [permissionGuard],
            data: { permission: 'DISTRICT_VIEW' }
          },

          {
            path: 'subdivision',
            loadComponent: () =>
              import('./pages/master/subdivision-list/subdivision-list')
                .then(m => m.SubdivisionList),
            canActivate: [permissionGuard],
            data: { permission: 'SUBDIVISION_VIEW' }
          },

          {
            path: 'block',
            loadComponent: () =>
              import('./pages/master/block-list/block-list')
                .then(m => m.BlockList),
            canActivate: [permissionGuard],
            data: { permission: 'BLOCK_VIEW' }
          },

          {
            path: 'panchayat',
            loadComponent: () =>
              import('./pages/master/panchayat-list/panchayat-list')
                .then(m => m.PanchayatList),
            canActivate: [permissionGuard],
            data: { permission: 'PANCHAYAT_VIEW' }
          },

          {
            path: 'ward',
            loadComponent: () =>
              import('./pages/master/ward-list/ward-list')
                .then(m => m.WardList),
            canActivate: [permissionGuard],
            data: { permission: 'WARD_VIEW' }
          },

          {
            path: 'thana',
            loadComponent: () =>
              import('./pages/master/thana-list/thana-list')
                .then(m => m.ThanaList),
            canActivate: [permissionGuard],
            data: { permission: 'THANA_VIEW' }
          },

          {
            path: 'scheme',
            loadComponent: () =>
              import('./pages/master/scheme-list/scheme-list')
                .then(m => m.SchemeList),
            canActivate: [permissionGuard],
            data: { permission: 'MASTER' }
          },

          {
            path: 'role',
            loadComponent: () =>
              import('./pages/master/role-list/role-list')
                .then(m => m.RoleList),
            canActivate: [permissionGuard],
            data: { mode: 'create', permission: 'ROLE_ADD' }
          },

          {
            path: 'role-list',
            loadComponent: () =>
              import('./pages/master/role-list/role-list')
                .then(m => m.RoleList),
            canActivate: [permissionGuard],
            data: {
              mode: 'list',
              permission: ['ROLE_LIST', 'ROLE_ADD', 'ROLE_EDIT', 'ROLE_DELETE']
            }
          },

          {
            path: 'designation',
            loadComponent: () =>
              import('./pages/master/designation-list/designation-list')
                .then(m => m.DesignationList),
            canActivate: [permissionGuard],
            data: { mode: 'create', permission: 'DESIGNATION_ADD' }
          },

          {
            path: 'designation-list',
            loadComponent: () =>
              import('./pages/master/designation-list/designation-list')
                .then(m => m.DesignationList),
            canActivate: [permissionGuard],
            data: {
              mode: 'list',
              permission: ['DESIGNATION_VIEW', 'DESIGNATION_ADD', 'DESIGNATION_EDIT', 'DESIGNATION_DELETE']
            }
          },

          {
            path: 'role-assignment',
            loadComponent: () =>
              import('./components/user-role/user-role')
                .then(m => m.UserRole),
            canActivate: [permissionGuard],
            data: { permission: 'USER_ROLE' }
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
        canActivate: [permissionGuard],
        data: { mode: 'create', permission: 'TASK_ADD' }
      },

      {
        path: 'tasks/report',
        loadComponent: () =>
          import('./pages/task/task-report/task-report')
            .then(m => m.TaskReport),
        canActivate: [permissionGuard],
        data: { permission: 'TASK_RESULT_VIEW' }
      },

      {
        path: 'tasks',
        loadComponent: () =>
          import('./pages/task/task-creation/task-creation')
            .then(m => m.TaskCreation),
        canActivate: [permissionGuard],
        data: {
          mode: 'list',
          permission: ['TASK_VIEW', 'TASK_EDIT', 'TASK_DELETE', 'TASK_DELEGATE']
        }
      },
       {
        path: 'tasks/report/submission/:taskRefNo',
        loadComponent: () =>
          import('./pages/task/task-submission-details/task-submission-details')
            .then(m => m.TaskSubmissionDetailsComponent),
        canActivate: [permissionGuard],
        data: { permission: 'TASK_VIEW' }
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
                  .then(m => m.RolePermission),
          canActivate: [permissionGuard],
          data: { permission: 'ROLE_PERMISSION_EDIT' }
        },
       
      {
        path: 'my-tasks',
        loadComponent: () =>
          import('./pages/task/my-task/my-task')
            .then(m => m.MyTask),
        canActivate: [permissionGuard],
        data: { permission: ['MY_TASK_VIEW', 'TASK_DELEGATE_VIEW'] }
      },
      {
        path: 'my-task-details',
        loadComponent: () =>
          import('./pages/task/my-task-details/my-task-details')
            .then(m => m.MyTaskDetails),
        canActivate: [permissionGuard],
        data: { permission: ['MY_TASK_VIEW', 'TASK_DELEGATE_VIEW'] }
      },

      {
        // Same page as tasks/report/submission, limited to the signed-in user's own assignments.
        path: 'my-task-report/:taskRefNo',
        loadComponent: () =>
          import('./pages/task/task-submission-details/task-submission-details')
            .then(m => m.TaskSubmissionDetailsComponent),
        canActivate: [permissionGuard],
        data: { permission: ['MY_TASK_VIEW', 'TASK_DELEGATE_VIEW'], mine: true }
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
