import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UserRole } from '../../models/user-role.model';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly auth = inject(AuthService);

  setRole(role: UserRole): void {
    this.auth.switchRole(role);
  }

  initials(): string {
    return this.auth
      .user()
      .name.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2);
  }

  roleButtonClass(role: UserRole): string {
    const base = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200';
    return this.auth.role() === role
      ? `${base} bg-white text-indigo-700 shadow-sm`
      : `${base} text-slate-500 hover:text-slate-700`;
  }
}
