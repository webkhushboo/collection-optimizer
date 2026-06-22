import { Injectable, signal, computed } from '@angular/core';
import { AppUser, UserRole } from '../models/user-role.model';

const MOCK_USERS: Record<UserRole, AppUser> = {
  agent: { id: 'USR-001', name: 'Alex Rivera', role: 'agent' },
  supervisor: { id: 'USR-002', name: 'Jordan Chen', role: 'supervisor' },
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly currentRole = signal<UserRole>('agent');

  readonly user = computed(() => MOCK_USERS[this.currentRole()]);
  readonly role = computed(() => this.currentRole());
  readonly isSupervisor = computed(() => this.currentRole() === 'supervisor');
  readonly isAgent = computed(() => this.currentRole() === 'agent');

  switchRole(role: UserRole): void {
    this.currentRole.set(role);
  }

  canViewAuditLog(): boolean {
    return this.isSupervisor();
  }

  canEscalate(): boolean {
    return this.isSupervisor();
  }

  canAnalyze(): boolean {
    return true;
  }

  canGenerateMessage(): boolean {
    return true;
  }
}
