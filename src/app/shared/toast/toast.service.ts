import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'info' | 'error' | 'warning';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly toasts = signal<Toast[]>([]);
  readonly items = this.toasts.asReadonly();

  show(message: string, type: ToastType = 'success', durationMs = 3500): void {
    const toast: Toast = {
      id: `toast-${Date.now()}`,
      message,
      type,
    };
    this.toasts.update((list) => [...list, toast]);
    setTimeout(() => this.dismiss(toast.id), durationMs);
  }

  dismiss(id: string): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
