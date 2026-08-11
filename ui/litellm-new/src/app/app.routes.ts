import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    children: [
      { path: '', redirectTo: 'model-list', pathMatch: 'full' },
      { path: 'credential-group', loadComponent: () => import('./pages/credential-group/credential-group.component').then(m => m.CredentialGroupComponent) },
      { path: 'virtual-key', loadComponent: () => import('./pages/virtual-key/virtual-key.component').then(m => m.VirtualKeyComponent) },
      { path: 'model-list', loadComponent: () => import('./pages/model-list/model-list.component').then(m => m.ModelListComponent) },
      { path: 'request-logs', loadComponent: () => import('./pages/request-logs/request-logs.component').then(m => m.RequestLogsComponent) },
      { path: 'audit-logs', loadComponent: () => import('./pages/audit-logs/audit-logs.component').then(m => m.AuditLogsComponent) },
      { path: 'model-usage-stats', loadComponent: () => import('./pages/model-usage-stats/model-usage-stats.component').then(m => m.ModelUsageStatsComponent) },
      { path: 'account', loadComponent: () => import('./pages/account/account.component').then(m => m.AccountComponent) }
    ]
  }
];
