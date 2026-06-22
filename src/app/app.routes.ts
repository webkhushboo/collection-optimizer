import { Routes } from '@angular/router';
import { BorrowerDashboardComponent } from './pages/borrower-dashboard/borrower-dashboard.component';
import { BorrowerDetailsComponent } from './pages/borrower-details/borrower-details.component';
import { AuditLogComponent } from './pages/audit-log/audit-log.component';
import { supervisorGuard } from './shared/guards/supervisor.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: BorrowerDashboardComponent },
  { path: 'borrower/:id', component: BorrowerDetailsComponent },
  { path: 'audit', component: AuditLogComponent, canActivate: [supervisorGuard] },
  { path: '**', redirectTo: 'dashboard' },
];
