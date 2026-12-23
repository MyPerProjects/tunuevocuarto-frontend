import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule],
  template: `
    <div class="p-6 max-w-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <div class="flex items-start gap-3.5">
        <div
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
          [ngClass]="
            data.isDanger
              ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
          "
        >
          <mat-icon>{{ data.isDanger ? 'warning_amber' : 'help_outline' }}</mat-icon>
        </div>
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white m-0 leading-snug">
            {{ data.title }}
          </h2>
          <p class="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line m-0">
            {{ data.message }}
          </p>
        </div>
      </div>

      <div class="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
        <button
          type="button"
          (click)="close(false)"
          class="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {{ data.cancelText || 'Cancelar' }}
        </button>
        <button
          type="button"
          (click)="close(true)"
          class="rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm transition cursor-pointer"
          [ngClass]="
            data.isDanger
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-emerald-600 hover:bg-emerald-700'
          "
        >
          {{ data.confirmText || 'Confirmar' }}
        </button>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent>);

  close(result: boolean) {
    this.dialogRef.close(result);
  }
}
