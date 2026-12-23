import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TenantService } from '../../services/tenant';
import { LeaseService } from '../../services/lease';
import { Tenant } from '../../models/tenant.model';
import { Lease } from '../../models/lease.model';
import { extractApiErrorMessage } from '../../core/utils/error.util';
import { ConfirmDialogComponent } from '../shared/confirm-dialog/confirm-dialog';

import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-tenant-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
  ],
  templateUrl: './tenant-list.html',
  styleUrl: './tenant-list.css',
})
export class TenantListComponent implements OnInit {
  private tenantService = inject(TenantService);
  private leaseService = inject(LeaseService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  tenants: Tenant[] = [];
  activeLeaseByTenantId = new Map<number, Lease>();
  searchTerm = '';
  deletingTenantId: number | null = null;

  ngOnInit() {
    this.loadTenants();
  }

  get filteredTenants(): Tenant[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.tenants;

    return this.tenants.filter((tenant) => {
      const fullName = `${tenant.firstName} ${tenant.lastName}`.toLowerCase();
      const lease = tenant.id ? this.activeLeaseByTenantId.get(tenant.id) : undefined;
      const room = (lease?.unit?.unitNumber || '').toLowerCase();
      return (
        fullName.includes(term) ||
        tenant.dni.toLowerCase().includes(term) ||
        tenant.phoneNumber.toLowerCase().includes(term) ||
        room.includes(term)
      );
    });
  }

  loadTenants() {
    forkJoin({
      tenants: this.tenantService.getAll(),
      activeLeases: this.leaseService.getAll(undefined, 'activo', undefined),
    }).subscribe({
      next: ({ tenants, activeLeases }) => {
        this.tenants = tenants;
        this.activeLeaseByTenantId.clear();
        for (const lease of activeLeases) {
          if (lease.tenant?.id) {
            this.activeLeaseByTenantId.set(lease.tenant.id, lease);
          }
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.snackBar.open(
          extractApiErrorMessage(err, 'No se pudo cargar el padrón de inquilinos.'),
          'Cerrar',
          { duration: 4000 },
        );
      },
    });
  }

  getTenantActiveLease(tenantId?: number): Lease | undefined {
    return tenantId ? this.activeLeaseByTenantId.get(tenantId) : undefined;
  }

  getWhatsAppUrl(phone: string): string {
    let digits = (phone || '').replace(/\D/g, '');
    if (digits.length === 9 && digits.startsWith('9')) {
      digits = `51${digits}`;
    }
    return `https://wa.me/${digits}`;
  }

  goToCreate() {
    this.router.navigate(['/tenants/new']);
  }

  goToEdit(id: number | undefined) {
    if (id === undefined) return;
    this.router.navigate([`/tenants/edit/${id}`]);
  }

  deleteTenant(id: number | undefined) {
    if (id === undefined || this.deletingTenantId === id) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar inquilino',
        message: '¿Estás seguro de eliminar permanentemente a este inquilino del padrón maestro?',
        confirmText: 'Sí, eliminar',
        isDanger: true,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.deletingTenantId = id;
      this.cdr.detectChanges();

      this.tenantService.delete(id).subscribe({
        next: () => {
          this.deletingTenantId = null;
          this.tenants = this.tenants.filter((t) => t.id !== id);
          this.activeLeaseByTenantId.delete(id);
          this.snackBar.open('Inquilino eliminado correctamente.', 'Cerrar', { duration: 3000 });
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.deletingTenantId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo eliminar el registro.'),
            'Cerrar',
            { duration: 5000 },
          );
        },
      });
    });
  }
}
