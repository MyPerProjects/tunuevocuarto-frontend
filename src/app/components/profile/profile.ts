import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { UserService } from '../../services/user';
import { WhatsappService } from '../../services/whatsapp';
import { Router } from '@angular/router';
import { extractApiErrorMessage } from '../../core/utils/error.util';
import { clearAuthSession } from '../../core/utils/jwt.util';

import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatIconModule,
    MatSnackBarModule,
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class ProfileComponent implements OnInit {
  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private whatsappService = inject(WhatsappService);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  profileForm: FormGroup;
  loading = false;

  constructor() {
    this.profileForm = this.fb.group({
      firstName: [{ value: '', disabled: true }],
      lastName: [{ value: '', disabled: true }],
      email: [{ value: '', disabled: true }],

      // Yape: Campo obligatorio, inicia con 9 y tiene 9 dígitos exactamente
      yapeNumber: ['', [Validators.required, Validators.pattern(/^9\d{8}$/)]],

      // BCP: Opcional, pero si se escribe algo debe cumplir con los 14 dígitos numéricos
      bcpAccount: ['', [Validators.pattern(/^\d{14}$/)]],
    });
  }

  ngOnInit() {
    this.loadProfile();
  }

  loadProfile() {
    this.userService.getProfile().subscribe({
      next: (user) => {
        this.profileForm.patchValue(user);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar perfil real de la base de datos:', err);
        this.snackBar.open('No se pudo cargar la información del perfil', 'Cerrar', {
          duration: 4000,
        });
      },
    });
  }

  saveChanges() {
    if (this.profileForm.valid) {
      this.loading = true;
      this.cdr.detectChanges();

      const payload = {
        yapeNumber: (this.profileForm.value.yapeNumber ?? '').trim(),
        bcpAccount: (this.profileForm.value.bcpAccount ?? '').trim(),
      };

      this.userService.updateProfile(payload).subscribe({
        next: () => {
          this.snackBar.open('Perfil actualizado correctamente', 'Cerrar', { duration: 3000 });
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error al guardar mutaciones del perfil:', err);
          this.snackBar.open(
            extractApiErrorMessage(err, 'Error al actualizar los datos bancarios'),
            'Cerrar',
            { duration: 4000 },
          );
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
    }
  }

  get whatsappPreviewMessage(): string {
    const yape = String(this.profileForm.get('yapeNumber')?.value ?? '').trim();
    const bcp = String(this.profileForm.get('bcpAccount')?.value ?? '').trim();

    const lines: string[] = [];
    if (yape) {
      lines.push(`📲 Puedes realizar tu pago vía Yape al: ${yape}`);
    }
    if (bcp) {
      const prefix = lines.length > 0 ? '💳 O vía BCP:' : '💳 Puedes realizar tu pago vía BCP:';
      lines.push(`${prefix} ${bcp}`);
    }

    const paymentBlock = lines.length > 0 ? `\n\n${lines.join('\n')}` : '';
    return `Hola Carlos, te saludamos de CuarTech. 🏠 Te recordamos que hoy vence la mensualidad de tu cuarto (C-101) por el monto de S/ 450.00.${paymentBlock}\n\nPor favor, envía la captura del comprobante una vez realizado. ¡Muchas gracias!`;
  }

  logout() {
    this.whatsappService.disconnectSocket();
    clearAuthSession();
    void this.router.navigate(['/welcome']);
  }
}
