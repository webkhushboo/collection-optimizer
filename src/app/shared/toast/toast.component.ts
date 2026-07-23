import { Component, inject } from '@angular/core';
import { ToastService, ToastType } from './toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss',
})
export class ToastComponent {
  readonly toastService = inject(ToastService);

  toastClass(type: string): string {
    const map: Record<ToastType, string> = {
      success: 'bg-emerald-50 text-emerald-900 border-emerald-200',
      info: 'bg-slate-50 text-slate-800 border-slate-200',
      warning: 'bg-amber-50 text-amber-900 border-amber-200',
      error: 'bg-red-50 text-red-900 border-red-200',
    };
    return map[type as ToastType] ?? map.info;
  }

  icon(type: string): string {
    if (type === 'success') return '✓';
    if (type === 'error') return '!';
    if (type === 'warning') return '⚠';
    return 'ℹ';
  }
}
