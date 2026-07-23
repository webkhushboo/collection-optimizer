import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  template: `
    <div class="px-6 py-12 text-center" role="status">
      <div
        class="mx-auto mb-3 w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" class="w-5 h-5" stroke="currentColor" stroke-width="1.8">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
        </svg>
      </div>
      <p class="text-sm font-semibold text-slate-800">{{ title }}</p>
      @if (detail) {
        <p class="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">{{ detail }}</p>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  @Input() title = 'Nothing to show';
  @Input() detail = '';
}
