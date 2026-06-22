import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss',
})
export class ToastComponent {
  readonly toastService = inject(ToastService);

  toastClass(type: string): string {
    const map: Record<string, string> = {
      success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      info: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      error: 'bg-red-50 text-red-800 border-red-200',
    };
    return map[type] ?? map['info'];
  }

  icon(type: string): string {
    if (type === 'success') return '✓';
    if (type === 'error') return '!';
    return 'ℹ';
  }
}
