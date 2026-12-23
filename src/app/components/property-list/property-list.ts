import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PropertyService } from '../../services/property';
import { LeaseService } from '../../services/lease';
import { Property as BaseProperty, Floor, Unit } from '../../models/property.model';
import { Lease } from '../../models/lease.model';
import { extractApiErrorMessage } from '../../core/utils/error.util';
import { ConfirmDialogComponent } from '../shared/confirm-dialog/confirm-dialog';
import { LeasePaymentsDialogComponent } from '../shared/lease-payments-dialog/lease-payments-dialog';

import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';

interface UIProperty extends BaseProperty {
  isExpanded?: boolean;
  isEditing?: boolean;
  backupFloors?: string;
  isAddingFloor?: boolean;
  selectedFloorId?: number;
  selectedUnit?: Unit | null;
  newFloorNumbers?: {
    roomCount: number;
    miniCount: number;
    deptCount: number;
  };
}

@Component({
  selector: 'app-property-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
  ],
  templateUrl: './property-list.html',
  styleUrl: './property-list.css',
})
export class PropertyListComponent implements OnInit {
  private propertyService = inject(PropertyService);
  private leaseService = inject(LeaseService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  properties: UIProperty[] = [];
  activeLeaseByUnitId = new Map<number, Lease>();
  savingPropertyId: number | null = null;
  deletingPropertyId: number | null = null;

  ngOnInit() {
    this.loadProperties();
  }

  loadProperties() {
    forkJoin({
      properties: this.propertyService.getAll(),
      activeLeases: this.leaseService.getAll(undefined, 'activo', undefined),
    }).subscribe({
      next: ({ properties, activeLeases }) => {
        this.activeLeaseByUnitId.clear();
        for (const lease of activeLeases) {
          if (lease.unit?.id) {
            this.activeLeaseByUnitId.set(lease.unit.id, lease);
          }
        }

        this.properties = properties.map((prop) => ({
          ...prop,
          isExpanded: false,
          isEditing: false,
          isAddingFloor: false,
          selectedUnit: null,
        }));
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.snackBar.open(
          extractApiErrorMessage(err, 'Error al cargar tus propiedades.'),
          'Cerrar',
          { duration: 4000 },
        );
      },
    });
  }

  getPropertyStats(prop: UIProperty) {
    const units = prop.floors.flatMap((f) => f.units || []);
    const total = units.length;
    const occupied = units.filter((u) => u.status === 'ocupado').length;
    const available = units.filter((u) => u.status === 'vacio').length;
    const maintenance = units.filter((u) => u.status === 'mantenimiento').length;
    const percentage = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return { total, occupied, available, maintenance, percentage };
  }

  selectUnit(prop: UIProperty, floor: Floor, unit: Unit) {
    if (prop.isEditing) return;

    if (prop.selectedUnit?.id === unit.id) {
      prop.selectedUnit = null;
      prop.selectedFloorId = undefined;
    } else {
      prop.selectedUnit = unit;
      prop.selectedFloorId = floor.id;
    }
    this.cdr.detectChanges();
  }

  getSelectedUnitLease(prop: UIProperty): Lease | undefined {
    const unitId = prop.selectedUnit?.id;
    return unitId ? this.activeLeaseByUnitId.get(unitId) : undefined;
  }

  rentSelectedUnit(prop: UIProperty) {
    if (!prop.id || !prop.selectedFloorId || !prop.selectedUnit?.id) return;
    this.router.navigate(['/leases/new'], {
      queryParams: {
        propertyId: prop.id,
        floorId: prop.selectedFloorId,
        unitId: prop.selectedUnit.id,
      },
    });
  }

  openLeaseHistory(lease: Lease) {
    this.dialog.open(LeasePaymentsDialogComponent, {
      data: { lease },
      width: '92vw',
      maxWidth: '520px',
    });
  }

  getBillingDay(startDate?: string): number | null {
    if (!startDate) return null;
    const match = /^\d{4}-\d{2}-(\d{2})/.exec(startDate);
    if (match) return parseInt(match[1], 10);
    const parsed = new Date(startDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed.getUTCDate();
  }

  getWhatsAppUrl(phone?: string): string {
    let digits = (phone || '').replace(/\D/g, '');
    if (digits.length === 9 && digits.startsWith('9')) {
      digits = `51${digits}`;
    }
    return `https://wa.me/${digits}`;
  }

  toggleExpand(property: UIProperty) {
    if (property.isExpanded && property.isEditing) {
      this.cancelEditing(property);
    }
    property.isExpanded = !property.isExpanded;
    if (!property.isExpanded) {
      property.selectedUnit = null;
      property.selectedFloorId = undefined;
    }
    this.cdr.detectChanges();
  }

  enableEditing(property: UIProperty) {
    property.backupFloors = JSON.stringify(property.floors);
    property.isExpanded = true;
    property.isEditing = true;
    property.isAddingFloor = false;
    property.selectedUnit = null;
    this.cdr.detectChanges();
  }

  cancelEditing(property: UIProperty) {
    if (property.backupFloors) {
      property.floors = JSON.parse(property.backupFloors);
    }
    property.isEditing = false;
    property.isAddingFloor = false;
    this.cdr.detectChanges();
  }

  startNewFloorSetup(property: UIProperty) {
    property.isAddingFloor = true;
    property.newFloorNumbers = { roomCount: 0, miniCount: 0, deptCount: 0 };
    this.cdr.detectChanges();
  }

  toggleUnitStatus(unit: Unit, event?: Event) {
    event?.stopPropagation();
    if (unit.status === 'ocupado') return;

    if (unit.status === 'vacio') {
      unit.status = 'mantenimiento';
    } else if (unit.status === 'mantenimiento') {
      unit.status = 'vacio';
    }

    this.cdr.detectChanges();
  }

  generateInlineFloorUnits(property: UIProperty) {
    if (!property.newFloorNumbers) return;

    const totalUnits =
      Number(property.newFloorNumbers.roomCount) +
      Number(property.newFloorNumbers.miniCount) +
      Number(property.newFloorNumbers.deptCount);

    if (totalUnits <= 0) {
      this.snackBar.open(
        'Debes agregar al menos un cuarto, mini-depa o departamento para generar el piso.',
        'Cerrar',
        { duration: 3500 },
      );
      return;
    }

    const nextFloorLevel = property.floors.length + 1;
    const generatedUnits: Unit[] = [];
    let currentUnitIndex = 1;
    const defaultBasePrice = 300;

    for (let i = 0; i < property.newFloorNumbers.roomCount; i++) {
      generatedUnits.push({
        unitNumber: `C-${nextFloorLevel}${String(currentUnitIndex).padStart(2, '0')}`,
        price: defaultBasePrice,
        status: 'vacio',
        type: 'Cuarto',
      });
      currentUnitIndex++;
    }

    for (let i = 0; i < property.newFloorNumbers.miniCount; i++) {
      generatedUnits.push({
        unitNumber: `M-${nextFloorLevel}${String(currentUnitIndex).padStart(2, '0')}`,
        price: Math.round(defaultBasePrice * 1.8),
        status: 'vacio',
        type: 'Mini-Depa',
      });
      currentUnitIndex++;
    }

    for (let i = 0; i < property.newFloorNumbers.deptCount; i++) {
      generatedUnits.push({
        unitNumber: `D-${nextFloorLevel}${String(currentUnitIndex).padStart(2, '0')}`,
        price: Math.round(defaultBasePrice * 2.5),
        status: 'vacio',
        type: 'Departamento',
      });
      currentUnitIndex++;
    }

    const newFloor: Floor = {
      level: nextFloorLevel,
      units: generatedUnits,
    };

    property.floors.push(newFloor);
    property.isAddingFloor = false;
    property.newFloorNumbers = { roomCount: 0, miniCount: 0, deptCount: 0 };
    this.cdr.detectChanges();
  }

  savePropertyChanges(property: UIProperty) {
    if (!property.id || this.savingPropertyId === property.id) return;

    const hasInvalidPrice = property.floors.some((f) =>
      f.units.some((u) => !Number(u.price) || Number(u.price) <= 0),
    );
    if (hasInvalidPrice) {
      this.snackBar.open('Todas las unidades deben tener un precio mayor a S/ 0.', 'Cerrar', {
        duration: 4000,
      });
      return;
    }

    const cleanPayload = {
      name: property.name,
      address: property.address,
      imageUrl: property.imageUrl,
      floors: property.floors.map((f) => ({
        id: f.id ? Number(f.id) : undefined,
        level: Number(f.level),
        units: f.units.map((u) => ({
          id: u.id ? Number(u.id) : undefined,
          unitNumber: u.unitNumber,
          price: Number(u.price),
          status: u.status,
          type: u.type,
        })),
      })),
    };

    this.savingPropertyId = property.id;
    this.cdr.detectChanges();

    this.propertyService.update(property.id, cleanPayload).subscribe({
      next: () => {
        this.savingPropertyId = null;
        this.snackBar.open('¡Propiedad e inventario actualizados con éxito!', 'Cerrar', {
          duration: 3500,
        });
        property.isEditing = false;
        property.isAddingFloor = false;
        this.loadProperties();
      },
      error: (err) => {
        this.savingPropertyId = null;
        this.cdr.detectChanges();
        this.snackBar.open(
          extractApiErrorMessage(err, 'Error de validación al guardar cambios.'),
          'Cerrar',
          { duration: 4500 },
        );
      },
    });
  }

  deleteProperty(id: number) {
    if (this.deletingPropertyId === id) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Eliminar propiedad',
        message:
          '¿Estás seguro de eliminar esta propiedad y todos sus pisos y habitaciones? Esta acción no se puede deshacer.',
        confirmText: 'Sí, eliminar',
        isDanger: true,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) return;

      this.deletingPropertyId = id;
      this.cdr.detectChanges();

      this.propertyService.delete(id).subscribe({
        next: () => {
          this.deletingPropertyId = null;
          this.properties = this.properties.filter((p) => p.id !== id);
          this.snackBar.open('Propiedad eliminada correctamente.', 'Cerrar', { duration: 3000 });
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.deletingPropertyId = null;
          this.cdr.detectChanges();
          this.snackBar.open(
            extractApiErrorMessage(err, 'No se pudo eliminar la propiedad.'),
            'Cerrar',
            { duration: 5000 },
          );
        },
      });
    });
  }

  goToDesigner() {
    this.router.navigate(['/property-designer']);
  }
}
