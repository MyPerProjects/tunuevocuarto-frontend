import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Lease, LeasePayment } from '../../../models/lease.model';
import { LeaseService } from '../../../services/lease';

export interface LeasePaymentsDialogData {
  lease: Lease;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

@Component({
  selector: 'app-lease-payments-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="w-full max-w-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <div
        class="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
          >
            <mat-icon>receipt_long</mat-icon>
          </div>
          <div class="min-w-0">
            <h2 class="text-lg font-extrabold text-slate-900 dark:text-white m-0">
              Historial de Pagos
            </h2>
            <p class="truncate text-xs text-slate-500 dark:text-slate-400 m-0 mt-0.5">
              {{ data.lease.tenant?.firstName }} {{ data.lease.tenant?.lastName }} · Cuarto
              {{ data.lease.unit?.unitNumber }} ({{ data.lease.unit?.floor?.property?.name }})
            </p>
          </div>
        </div>
        <button
          type="button"
          (click)="close()"
          class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
        >
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div class="px-6 py-4 max-h-[60vh] overflow-y-auto">
        <div
          *ngIf="loading"
          class="flex flex-col items-center justify-center py-10 gap-3 text-slate-500 dark:text-slate-400"
        >
          <mat-spinner diameter="38"></mat-spinner>
          <p class="text-sm m-0">Cargando mensualidades...</p>
        </div>

        <div
          *ngIf="!loading && errorMsg"
          class="flex flex-col items-center justify-center py-10 gap-2 text-rose-600 dark:text-rose-400 text-center"
        >
          <mat-icon class="!text-[34px] !w-[34px] !h-[34px]">error_outline</mat-icon>
          <p class="text-sm m-0">{{ errorMsg }}</p>
        </div>

        <div
          *ngIf="!loading && !errorMsg && payments.length === 0"
          class="flex flex-col items-center justify-center py-10 gap-2 text-slate-400 dark:text-slate-500 text-center"
        >
          <mat-icon class="!text-[34px] !w-[34px] !h-[34px]">history</mat-icon>
          <p class="text-sm m-0">Aún no hay pagos mensuales registrados para este contrato.</p>
        </div>

        <div *ngIf="!loading && !errorMsg && payments.length > 0" class="space-y-2.5">
          <div
            *ngFor="let payment of payments"
            class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 px-4 py-3.5"
          >
            <div class="min-w-0">
              <p class="text-sm font-bold text-slate-900 dark:text-white m-0">
                {{ getPeriodLabel(payment.periodMonth, payment.periodYear) }}
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400 m-0 mt-0.5">
                Vencimiento: {{ formatYmd(payment.dueDate) }}
              </p>
              <p
                *ngIf="payment.paidAt"
                class="text-xs font-medium text-emerald-600 dark:text-emerald-400 m-0 mt-0.5"
              >
                Pagado el {{ payment.paidAt | date: 'dd/MM/yyyy, h:mm a' }}
              </p>
            </div>

            <div class="flex flex-col items-end shrink-0 gap-1.5">
              <span class="text-sm font-extrabold text-slate-900 dark:text-white">
                S/ {{ payment.amount | number: '1.2-2' }}
              </span>
              <span
                class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                [ngClass]="
                  payment.status === 'pagado'
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300'
                "
              >
                {{ payment.status === 'pagado' ? 'Pagado' : 'Pendiente' }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex justify-end px-6 py-4 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          (click)="close()"
          class="rounded-xl bg-slate-900 dark:bg-slate-800 hover:opacity-90 px-5 py-2.5 text-sm font-bold text-white transition cursor-pointer"
        >
          Cerrar
        </button>
      </div>
    </div>
  `,
})
export class LeasePaymentsDialogComponent implements OnInit {
  readonly data = inject<LeasePaymentsDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<LeasePaymentsDialogComponent>);
  private readonly leaseService = inject(LeaseService);
  private readonly cdr = inject(ChangeDetectorRef);

  payments: LeasePayment[] = [];
  loading = true;
  errorMsg = '';

  ngOnInit() {
    this.leaseService.getPayments(this.data.lease.id).subscribe({
      next: (res) => {
        this.payments = res;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.errorMsg = 'No se pudo cargar el historial de pagos.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  getPeriodLabel(month: number, year: number): string {
    return `${MONTH_NAMES[month - 1] || 'Mes'} ${year}`;
  }

  formatYmd(ymd: string): string {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(ymd)) return ymd;
    const [y, m, d] = ymd.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }

  close() {
    this.dialogRef.close();
  }
}
