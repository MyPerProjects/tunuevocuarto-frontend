import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PropertyService } from '../../services/property';
import { Property, Floor, Unit } from '../../models/property.model';
import { Router } from '@angular/router';
import { extractApiErrorMessage } from '../../core/utils/error.util';

import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

interface FloorMatrix {
  floorNumber: number;
  roomCount: number;
  miniCount: number;
  deptCount: number;
}

@Component({
  selector: 'app-property-designer',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatSnackBarModule],
  templateUrl: './property-designer.html',
  styleUrl: './property-designer.css',
})
export class PropertyDesignerComponent {
  private propertyService = inject(PropertyService);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  propertyName = '';
  propertyAddress = '';

  floorsMatrix: FloorMatrix[] = [{ floorNumber: 1, roomCount: 0, miniCount: 0, deptCount: 0 }];

  generatedFloors: Floor[] = [];
  isGenerated = false;
  saving = false;

  addFloorRow() {
    const nextFloor = this.floorsMatrix.length + 1;
    this.floorsMatrix.push({
      floorNumber: nextFloor,
      roomCount: 0,
      miniCount: 0,
      deptCount: 0,
    });
    this.isGenerated = false;
  }

  removeFloorRow(index: number) {
    if (this.floorsMatrix.length > 1) {
      this.floorsMatrix.splice(index, 1);
      this.floorsMatrix.forEach((f, i) => (f.floorNumber = i + 1));
      this.isGenerated = false;
    }
  }

  previewInventory() {
    let totalUnitsAcumuladas = 0;
    for (const floor of this.floorsMatrix) {
      totalUnitsAcumuladas +=
        Number(floor.roomCount || 0) + Number(floor.miniCount || 0) + Number(floor.deptCount || 0);
    }

    if (totalUnitsAcumuladas <= 0) {
      this.snackBar.open(
        'No puedes generar un desglose vacío. Añade al menos una unidad en algún piso.',
        'Cerrar',
        { duration: 3500 },
      );
      this.isGenerated = false;
      return;
    }

    this.generatedFloors = [];
    const basePriceSugerido = 300;

    for (const matrix of this.floorsMatrix) {
      const floorUnits: Unit[] = [];
      let currentUnitIndex = 1;

      for (let i = 0; i < matrix.roomCount; i++) {
        const formattedIndex = String(currentUnitIndex).padStart(2, '0');
        floorUnits.push({
          unitNumber: `C-${matrix.floorNumber}${formattedIndex}`,
          price: basePriceSugerido,
          status: 'vacio',
          type: 'Cuarto',
        });
        currentUnitIndex++;
      }

      for (let i = 0; i < matrix.miniCount; i++) {
        const formattedIndex = String(currentUnitIndex).padStart(2, '0');
        floorUnits.push({
          unitNumber: `M-${matrix.floorNumber}${formattedIndex}`,
          price: Math.round(basePriceSugerido * 1.8),
          status: 'vacio',
          type: 'Mini-Depa',
        });
        currentUnitIndex++;
      }

      for (let i = 0; i < matrix.deptCount; i++) {
        const formattedIndex = String(currentUnitIndex).padStart(2, '0');
        floorUnits.push({
          unitNumber: `D-${matrix.floorNumber}${formattedIndex}`,
          price: Math.round(basePriceSugerido * 2.5),
          status: 'vacio',
          type: 'Departamento',
        });
        currentUnitIndex++;
      }

      this.generatedFloors.push({
        level: matrix.floorNumber,
        units: floorUnits,
      });
    }

    this.isGenerated = true;
  }

  saveProperty() {
    if (this.saving) return;

    if (!this.propertyName.trim() || !this.propertyAddress.trim()) {
      this.snackBar.open('Por favor, completa el nombre y la dirección de la propiedad.', 'Cerrar', {
        duration: 3500,
      });
      return;
    }

    if (this.generatedFloors.length === 0 || !this.isGenerated) {
      this.snackBar.open('Primero debes generar el desglose de unidades.', 'Cerrar', {
        duration: 3500,
      });
      return;
    }

    const hasInvalidPrice = this.generatedFloors.some((f) =>
      f.units.some((u) => !Number(u.price) || Number(u.price) <= 0),
    );
    if (hasInvalidPrice) {
      this.snackBar.open('Todas las unidades deben tener un precio mayor a S/ 0.', 'Cerrar', {
        duration: 4000,
      });
      return;
    }

    const propertyPayload: Property = {
      name: this.propertyName.trim(),
      address: this.propertyAddress.trim(),
      floors: this.generatedFloors.map((f) => ({
        level: f.level,
        units: f.units.map((u) => ({
          ...u,
          unitNumber: u.unitNumber.trim(),
          price: Number(u.price),
        })),
      })),
    };

    this.saving = true;
    this.cdr.detectChanges();

    this.propertyService.create(propertyPayload).subscribe({
      next: () => {
        this.saving = false;
        this.snackBar.open('¡Propiedad e inventario guardados con éxito!', 'Cerrar', {
          duration: 3500,
        });
        this.router.navigate(['/properties']);
      },
      error: (err) => {
        this.saving = false;
        this.cdr.detectChanges();
        this.snackBar.open(
          extractApiErrorMessage(err, 'Error al guardar la propiedad. Verifica los datos.'),
          'Cerrar',
          { duration: 4500 },
        );
      },
    });
  }
}
