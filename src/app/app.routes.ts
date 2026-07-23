import { Routes } from '@angular/router';
import { supervisorGuard } from './shared/guards/supervisor.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/borrower-dashboard/borrower-dashboard.component').then(
        (m) => m.BorrowerDashboardComponent
      ),
  },
  {
    path: 'borrower/:id',
    loadComponent: () =>
      import('./pages/borrower-details/borrower-details.component').then(
        (m) => m.BorrowerDetailsComponent
      ),
  },
  {
    path: 'audit',
    canActivate: [supervisorGuard],
    loadComponent: () =>
      import('./pages/audit-log/audit-log.component').then((m) => m.AuditLogComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
