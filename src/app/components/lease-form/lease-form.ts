import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { LeaseService } from '../../services/lease';
import { PropertyService } from '../../services/property';
import { TenantService } from '../../services/tenant';
import { extractApiErrorMessage } from '../../core/utils/error.util';

import { Property, Unit, Floor } from '../../models/property.model';
import { Tenant } from '../../models/tenant.model';
import { forkJoin } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-lease-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatSnackBarModule,
  ],
  templateUrl: './lease-form.html',
  styleUrl: './lease-form.css',
})
export class LeaseFormComponent implements OnInit {
  private leaseService = inject(LeaseService);
  private propertyService = inject(PropertyService);
  private tenantService = inject(TenantService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  properties: Property[] = [];
  tenants: Tenant[] = [];

  availableFloors: Floor[] = [];
  availableUnits: Unit[] = [];

  selectedPropertyId?: number;
  selectedFloorId?: number;
  saving = false;

  contract = {
    tenantId: 0,
    unitId: 0,
    startDate: new Date(),
    monthlyRent: 0,
  };

  ngOnInit() {
    this.loadFormCatalogs();
  }

  loadFormCatalogs() {
    forkJoin({
      allProperties: this.propertyService.getAll(),
      allTenants: this.tenantService.getAll(),
      allLeases: this.leaseService.getAll(undefined, 'activo', undefined),
    }).subscribe({
      next: (res) => {
        this.properties = res.allProperties;

        const busyTenantIds = res.allLeases.map((lease) => lease.tenant?.id);
        this.tenants = res.allTenants.filter((tenant) => !busyTenantIds.includes(tenant.id));

        // Si venimos desde "Alquilar este cuarto" en Propiedades, preseleccionamos todo
        const qPropertyId = Number(this.route.snapshot.queryParamMap.get('propertyId'));
        const qFloorId = Number(this.route.snapshot.queryParamMap.get('floorId'));
        const qUnitId = Number(this.route.snapshot.queryParamMap.get('unitId'));

        if (qPropertyId && this.properties.some((p) => p.id === qPropertyId)) {
          this.selectedPropertyId = qPropertyId;
          this.onPropertyChange(qPropertyId);

          if (qFloorId && this.availableFloors.some((f) => f.id === qFloorId)) {
            this.selectedFloorId = qFloorId;
            this.onFloorChange(qFloorId);

            if (qUnitId && this.availableUnits.some((u) => u.id === qUnitId)) {
              this.contract.unitId = qUnitId;
              this.onUnitChange(qUnitId);
            }
          }
        }

        this.cdr.detectChanges();
      },
      error: (err) => {
        this.snackBar.open(
          extractApiErrorMessage(err, 'No se pudieron cargar los datos para el contrato.'),
          'Cerrar',
          { duration: 4000 },
        );
      },
    });
  }

  onPropertyChange(propertyId: number) {
    this.availableFloors = [];
    this.availableUnits = [];
    this.selectedFloorId = undefined;
    this.contract.unitId = 0;
    this.contract.monthlyRent = 0;

    const currentProperty = this.properties.find((p) => p.id === propertyId);
    if (currentProperty && currentProperty.floors) {
      this.availableFloors = currentProperty.floors.filter((floor) =>
        floor.units.some((unit) => unit.status === 'vacio'),
      );
    }
    this.cdr.detectChanges();
  }

  onFloorChange(floorId: number) {
    this.availableUnits = [];
    this.contract.unitId = 0;
    this.contract.monthlyRent = 0;

    const currentFloor = this.availableFloors.find((f) => f.id === floorId);
    if (currentFloor && currentFloor.units) {
      this.availableUnits = currentFloor.units.filter((unit) => unit.status === 'vacio');
    }
    this.cdr.detectChanges();
  }

  onUnitChange(unitId: number) {
    const selectedUnit = this.availableUnits.find((u) => u.id === unitId);
    if (selectedUnit) {
      this.contract.monthlyRent = Number(selectedUnit.price);
    }
    this.cdr.detectChanges();
  }

  saveContract() {
    if (this.saving) return;

    if (
      !this.contract.tenantId ||
      !this.contract.unitId ||
      !this.contract.startDate ||
      !this.contract.monthlyRent
    ) {
      this.snackBar.open('Por favor, completa todos los campos del contrato.', 'Cerrar', {
        duration: 3500,
      });
      return;
    }

    const dateSelected = new Date(this.contract.startDate);
    const year = dateSelected.getFullYear();
    const month = String(dateSelected.getMonth() + 1).padStart(2, '0');
    const day = String(dateSelected.getDate()).padStart(2, '0');
    const formattedStartDate = `${year}-${month}-${day}`;

    const payload = {
      ...this.contract,
      startDate: formattedStartDate,
    };

    this.saving = true;
    this.cdr.detectChanges();

    this.leaseService.create(payload).subscribe({
      next: () => {
        this.saving = false;
        this.snackBar.open(
          '¡Contrato generado con éxito! La habitación pasó a estado OCUPADO.',
          'Cerrar',
          { duration: 3500 },
        );
        this.goBack();
      },
      error: (err) => {
        this.saving = false;
        this.cdr.detectChanges();
        this.snackBar.open(
          extractApiErrorMessage(err, 'No se pudo generar el contrato. Verifica los datos.'),
          'Cerrar',
          { duration: 4500 },
        );
      },
    });
  }

  goBack() {
    this.router.navigate(['/leases']);
  }
}
