import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TenantService } from '../../services/tenant';
import { Tenant } from '../../models/tenant.model';
import { extractApiErrorMessage } from '../../core/utils/error.util';

import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-tenant-form',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatSnackBarModule],
  templateUrl: './tenant-form.html',
  styleUrl: './tenant-form.css',
})
export class TenantFormComponent implements OnInit {
  private tenantService = inject(TenantService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  tenantId?: number;
  isEditMode = false;
  saving = false;

  tenant: Tenant = {
    firstName: '',
    lastName: '',
    dni: '',
    phoneNumber: '',
  };

  ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.tenantId = Number(idParam);
      this.isEditMode = true;
      this.loadTenantData(this.tenantId);
    }
  }

  loadTenantData(id: number) {
    this.tenantService.getById(id).subscribe({
      next: (data) => {
        this.tenant = data;

        if (this.tenant.phoneNumber && this.tenant.phoneNumber.startsWith('+51')) {
          this.tenant.phoneNumber = this.tenant.phoneNumber.replace('+51', '').trim();
        }

        this.cdr.detectChanges();
      },
      error: (err) => {
        this.snackBar.open(
          extractApiErrorMessage(err, 'Error al cargar los datos del inquilino.'),
          'Cerrar',
          { duration: 4000 },
        );
        this.goBack();
      },
    });
  }

  saveTenant() {
    if (this.saving) return;

    if (
      !this.tenant.firstName ||
      !this.tenant.lastName ||
      !this.tenant.dni ||
      !this.tenant.phoneNumber
    ) {
      this.snackBar.open('Por favor, completa todos los campos obligatorios.', 'Cerrar', {
        duration: 3500,
      });
      return;
    }

    if (this.tenant.dni.length !== 8) {
      this.snackBar.open('El DNI debe tener exactamente 8 dígitos.', 'Cerrar', {
        duration: 3500,
      });
      return;
    }

    const phoneClean = this.tenant.phoneNumber.trim();
    if (phoneClean.length !== 9 || !phoneClean.startsWith('9')) {
      this.snackBar.open('El número de celular debe tener 9 dígitos y empezar con 9.', 'Cerrar', {
        duration: 3500,
      });
      return;
    }

    const bodyPayload = {
      firstName: this.tenant.firstName.trim(),
      lastName: this.tenant.lastName.trim(),
      dni: this.tenant.dni.trim(),
      phoneNumber: `+51${phoneClean}`,
    };

    this.saving = true;
    this.cdr.detectChanges();

    if (this.isEditMode && this.tenantId) {
      this.tenantService.update(this.tenantId, bodyPayload).subscribe({
        next: () => {
          this.saving = false;
          this.snackBar.open('¡Inquilino actualizado con éxito!', 'Cerrar', { duration: 3000 });
          this.goBack();
        },
        error: (err) => {
          this.saving = false;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'Error al actualizar el inquilino.'),
            'Cerrar',
            { duration: 4500 },
          );
        },
      });
    } else {
      this.tenantService.create(bodyPayload).subscribe({
        next: () => {
          this.saving = false;
          this.snackBar.open('¡Inquilino registrado con éxito!', 'Cerrar', { duration: 3000 });
          this.goBack();
        },
        error: (err) => {
          this.saving = false;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo registrar el inquilino.'),
            'Cerrar',
            { duration: 4500 },
          );
        },
      });
    }
  }

  goBack() {
    this.router.navigate(['/tenants']);
  }
}
