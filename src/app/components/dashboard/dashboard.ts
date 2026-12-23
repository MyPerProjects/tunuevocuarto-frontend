import {
  Component,
  OnInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  inject,
  effect,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {
  CriticalAlert,
  DashboardService,
  DashboardSummaryData,
} from '../../services/dashboard';
import { LeaseService } from '../../services/lease';
import { WhatsappConnectionStatus, WhatsappService } from '../../services/whatsapp';
import { ThemeService } from '../../core/services/theme.service';
import { extractApiErrorMessage } from '../../core/utils/error.util';
import { ConfirmDialogComponent } from '../shared/confirm-dialog/confirm-dialog';
import { Subscription } from 'rxjs';

import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit, OnDestroy {
  private dashboardService = inject(DashboardService);
  private leaseService = inject(LeaseService);
  private whatsappService = inject(WhatsappService);
  private theme = inject(ThemeService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('occupancyChart') occupancyChartRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('revenueChart') revenueChartRef?: ElementRef<HTMLCanvasElement>;

  data: DashboardSummaryData | null = null;
  loading = true;
  whatsappStatus: WhatsappConnectionStatus | null = null;
  busyLeaseId: number | null = null;

  private chartInstances: Chart[] = [];
  private subs: Subscription[] = [];

  constructor() {
    effect(() => {
      this.theme.isDark();
      if (this.data && !this.loading) {
        setTimeout(() => this.initCharts(), 30);
      }
    });
  }

  ngOnInit() {
    this.loadDashboardData();
    this.loadWhatsappStatus();
  }

  loadWhatsappStatus() {
    const waSub = this.whatsappService.getInitialStatus().subscribe({
      next: (res) => {
        this.whatsappStatus = res.status;
        this.cdr.detectChanges();
      },
      error: () => {
        this.whatsappStatus = 'DISCONNECTED';
        this.cdr.detectChanges();
      },
    });
    this.subs.push(waSub);
  }

  loadDashboardData() {
    this.loading = true;
    const sub = this.dashboardService.getSummary().subscribe({
      next: (res) => {
        this.data = res;
        this.loading = false;
        this.cdr.detectChanges();

        setTimeout(() => {
          this.initCharts();
        }, 50);
      },
      error: (err) => {
        console.error('Error al cargar métricas reales del Dashboard:', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
    this.subs.push(sub);
  }

  markAlertAsPaid(alert: CriticalAlert) {
    if (this.busyLeaseId === alert.leaseId) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Confirmar pago recibido',
        message: `¿Confirmas que ${alert.tenantName} (Cuarto ${alert.unitNumber}) ya pagó S/ ${alert.monthlyRent.toFixed(2)}?\nSe registrará en el historial y se enviará la confirmación por WhatsApp.`,
        confirmText: 'Sí, marcar pagado',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.busyLeaseId = alert.leaseId;
      this.cdr.detectChanges();

      this.leaseService.updatePaymentStatus(alert.leaseId, 'al_dia').subscribe({
        next: () => {
          this.busyLeaseId = null;
          this.snackBar.open(
            `¡Pago de ${alert.tenantName} registrado con éxito!`,
            'Cerrar',
            { duration: 3500 },
          );
          this.loadDashboardData();
        },
        error: (err) => {
          this.busyLeaseId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo confirmar el pago.'),
            'Cerrar',
            { duration: 4000 },
          );
        },
      });
    });
  }

  getWhatsAppUrl(phone: string): string {
    let digits = (phone || '').replace(/\D/g, '');
    if (digits.length === 9 && digits.startsWith('9')) {
      digits = `51${digits}`;
    }
    return `https://wa.me/${digits}`;
  }

  private initCharts() {
    if (!this.data || !this.occupancyChartRef || !this.revenueChartRef) return;

    this.chartInstances.forEach((chart) => chart.destroy());
    this.chartInstances = [];

    const isDark = this.theme.isDark();
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : '#f1f5f9';
    const surfaceBorder = isDark ? '#0f172a' : '#ffffff';

    const occupancyCtx = this.occupancyChartRef.nativeElement.getContext('2d');
    if (occupancyCtx) {
      const occupancyChart = new Chart(occupancyCtx, {
        type: 'doughnut',
        data: {
          labels: ['Ocupados', 'Disponibles', 'Mantenimiento'],
          datasets: [
            {
              data: [
                this.data.kpis.occupiedUnits,
                this.data.kpis.availableUnits,
                this.data.kpis.maintenanceUnits,
              ],
              backgroundColor: ['#f43f5e', '#10b981', '#64748b'],
              borderWidth: 3,
              borderColor: surfaceBorder,
              hoverOffset: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: textColor,
                usePointStyle: true,
                padding: 18,
                font: { family: 'Inter', size: 12, weight: 500 },
              },
            },
          },
        },
      });
      this.chartInstances.push(occupancyChart);
    }

    const revenueCtx = this.revenueChartRef.nativeElement.getContext('2d');
    if (revenueCtx) {
      const labels = this.data.monthlyRevenueHistory.map((h) => h.monthName);
      const amounts = this.data.monthlyRevenueHistory.map((h) => h.amount);

      const revenueChart = new Chart(revenueCtx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Recaudación Real (S/)',
              data: amounts,
              backgroundColor: isDark ? '#10b981' : '#059669',
              hoverBackgroundColor: '#34d399',
              borderRadius: 10,
              maxBarThickness: 44,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: gridColor },
              ticks: {
                color: textColor,
                font: { family: 'Inter', size: 12 },
              },
              border: { display: false },
            },
            x: {
              grid: { display: false },
              ticks: {
                color: textColor,
                font: { family: 'Inter', size: 12 },
              },
              border: { display: false },
            },
          },
        },
      });
      this.chartInstances.push(revenueChart);
    }
  }

  ngOnDestroy() {
    this.subs.forEach((s) => s.unsubscribe());
    this.chartInstances.forEach((chart) => chart.destroy());
  }
}
