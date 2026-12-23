import { Component, OnInit, inject, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LeaseService } from '../../services/lease';
import { PropertyService } from '../../services/property';
import { Lease } from '../../models/lease.model';
import { Property } from '../../models/property.model';
import { extractApiErrorMessage } from '../../core/utils/error.util';
import { ConfirmDialogComponent } from '../shared/confirm-dialog/confirm-dialog';
import { LeasePaymentsDialogComponent } from '../shared/lease-payments-dialog/lease-payments-dialog';

import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-lease-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
  ],
  templateUrl: './lease-list.html',
  styleUrl: './lease-list.css',
})
export class LeaseListComponent implements OnInit {
  private leaseService = inject(LeaseService);
  private propertyService = inject(PropertyService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  leases: Lease[] = [];
  properties: Property[] = [];
  busyLeaseId: number | null = null;

  selectedProperty?: number;
  selectedStatus: string = '';
  selectedPaymentStatus: string = '';
  searchTerm: string = '';

  get filteredLeases(): Lease[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.leases;

    return this.leases.filter((lease) => {
      const fullName = `${lease.tenant?.firstName || ''} ${lease.tenant?.lastName || ''}`.toLowerCase();
      const dni = (lease.tenant?.dni || '').toLowerCase();
      const unit = (lease.unit?.unitNumber || '').toLowerCase();
      const prop = (lease.unit?.floor?.property?.name || '').toLowerCase();
      return (
        fullName.includes(term) ||
        dni.includes(term) ||
        unit.includes(term) ||
        prop.includes(term)
      );
    });
  }

  getBillingDay(startDate?: string): number | null {
    if (!startDate) return null;
    const match = /^\d{4}-\d{2}-(\d{2})/.exec(startDate);
    if (match) return parseInt(match[1], 10);
    const parsed = new Date(startDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed.getUTCDate();
  }

  resendReminder(lease: Lease) {
    if (lease.id === undefined || this.busyLeaseId === lease.id) return;

    const tenantName = lease.tenant?.firstName || 'el inquilino';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Reenviar recordatorio de cobro',
        message: `¿Deseas enviar nuevamente el recordatorio de pago por WhatsApp a ${tenantName} (Cuarto ${lease.unit?.unitNumber})?`,
        confirmText: 'Sí, enviar recordatorio',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.busyLeaseId = lease.id;
      this.cdr.detectChanges();

      this.leaseService.sendReminder(lease.id).subscribe({
        next: (res) => {
          this.busyLeaseId = null;
          this.cdr.detectChanges();
          this.snackBar.open(res.message || 'Recordatorio enviado por WhatsApp.', 'Cerrar', {
            duration: 3500,
          });
        },
        error: (err) => {
          this.busyLeaseId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo reenviar el recordatorio por WhatsApp.'),
            'Cerrar',
            { duration: 4500 },
          );
        },
      });
    });
  }

  displayedColumns: string[] = ['tenant', 'room', 'rent', 'status', 'actions'];

  isMobile: boolean = window.innerWidth <= 768;

  @HostListener('window:resize', ['$event'])
  onResize(event: any) {
    this.isMobile = event.target.innerWidth <= 768;
    this.cdr.detectChanges();
  }

  ngOnInit() {
    this.loadFiltersData();
    this.applyFilters();
  }

  loadFiltersData() {
    this.propertyService.getAll().subscribe({
      next: (data) => {
        this.properties = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar propiedades para filtros', err),
    });
  }

  onStatusChange() {
    if (this.selectedStatus === 'finalizado') {
      this.selectedPaymentStatus = '';
    }
    this.applyFilters();
  }

  applyFilters() {
    this.leaseService
      .getAll(
        this.selectedProperty,
        this.selectedStatus || undefined,
        this.selectedPaymentStatus || undefined,
      )
      .subscribe({
        next: (data) => {
          this.leases = data;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudieron cargar los contratos.'),
            'Cerrar',
            { duration: 4000 },
          );
        },
      });
  }

  openPaymentHistory(lease: Lease) {
    this.dialog.open(LeasePaymentsDialogComponent, {
      data: { lease },
      width: '92vw',
      maxWidth: '520px',
    });
  }

  togglePaymentStatus(lease: Lease) {
    if (lease.id === undefined || this.busyLeaseId === lease.id) return;

    const nextStatus: 'al_dia' | 'pendiente' =
      lease.paymentStatus === 'al_dia' ? 'pendiente' : 'al_dia';

    const tenantName = lease.tenant?.firstName || 'el inquilino';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: nextStatus === 'pendiente' ? 'Marcar pago pendiente' : 'Confirmar pago recibido',
        message:
          nextStatus === 'pendiente'
            ? `¿Deseas cambiar el estado a PENDIENTE?\nSe enviará automáticamente un recordatorio de cobro por WhatsApp con tus datos de Yape/BCP a ${tenantName}.`
            : `¿Deseas confirmar que ${tenantName} ya realizó el pago?\nSe registrará en el historial y se enviará un mensaje de confirmación por WhatsApp.`,
        confirmText: nextStatus === 'pendiente' ? 'Sí, marcar pendiente' : 'Sí, confirmar pago',
        isDanger: nextStatus === 'pendiente',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.busyLeaseId = lease.id;
      this.cdr.detectChanges();

      this.leaseService.updatePaymentStatus(lease.id, nextStatus).subscribe({
        next: () => {
          this.busyLeaseId = null;
          this.snackBar.open(
            nextStatus === 'pendiente'
              ? 'Recibo marcado como pendiente.'
              : '¡Pago confirmado y registrado en el historial!',
            'Cerrar',
            { duration: 3500 },
          );
          this.applyFilters();
        },
        error: (err) => {
          this.busyLeaseId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo actualizar el estado de pago.'),
            'Cerrar',
            { duration: 4000 },
          );
        },
      });
    });
  }

  terminateContract(id: number | undefined) {
    if (id === undefined || this.busyLeaseId === id) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Finalizar contrato',
        message:
          'Se registrará la fecha de salida y la habitación volverá a estar DISPONIBLE de inmediato.',
        confirmText: 'Finalizar contrato',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.busyLeaseId = id;
      this.cdr.detectChanges();

      this.leaseService.terminate(id).subscribe({
        next: () => {
          this.busyLeaseId = null;
          this.snackBar.open('Contrato finalizado con éxito.', 'Cerrar', { duration: 3500 });
          this.applyFilters();
        },
        error: (err) => {
          this.busyLeaseId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'Error al finalizar el contrato.'),
            'Cerrar',
            { duration: 4000 },
          );
        },
      });
    });
  }

  deleteContract(id: number | undefined) {
    if (id === undefined || this.busyLeaseId === id) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar contrato permanentemente',
        message:
          'Esto liberará la habitación a estado disponible y borrará el contrato y su historial de pagos de raíz.',
        confirmText: 'Sí, eliminar',
        isDanger: true,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.busyLeaseId = id;
      this.cdr.detectChanges();

      this.leaseService.delete(id).subscribe({
        next: () => {
          this.busyLeaseId = null;
          this.snackBar.open('Contrato eliminado del sistema.', 'Cerrar', { duration: 3500 });
          this.applyFilters();
        },
        error: (err) => {
          this.busyLeaseId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo eliminar el contrato.'),
            'Cerrar',
            { duration: 4000 },
          );
        },
      });
    });
  }

  goToCreate() {
    this.router.navigate(['/leases/new']);
  }
}
