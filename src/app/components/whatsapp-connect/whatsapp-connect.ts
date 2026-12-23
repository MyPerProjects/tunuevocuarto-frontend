import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WhatsappConnectionStatus, WhatsappService } from '../../services/whatsapp';
import { extractApiErrorMessage } from '../../core/utils/error.util';
import { Subscription } from 'rxjs';
import * as QRCode from 'qrcode';

import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-whatsapp-connect',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule, MatIconModule, MatSnackBarModule],
  templateUrl: './whatsapp-connect.html',
  styleUrl: './whatsapp-connect.css',
})
export class WhatsappConnectComponent implements OnInit, OnDestroy {
  private whatsappService = inject(WhatsappService);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);

  status: WhatsappConnectionStatus = 'LOADING';
  qrCodeDataUrl: string = '';
  connectedPhone: string | null = null;
  testPhoneInput: string = '';
  sendingTest = false;

  private subs: Subscription[] = [];

  ngOnInit() {
    this.whatsappService.connectSocket();
    this.loadInitialStatus();

    const statusSub = this.whatsappService.onStatusChanged.subscribe((newStatus) => {
      this.status = newStatus;

      if (newStatus === 'CONNECTED') {
        this.qrCodeDataUrl = '';
        // Consultamos el número vinculado recién conectado
        this.loadInitialStatus();
      } else {
        this.qrCodeDataUrl = '';
        this.connectedPhone = null;
      }

      this.cdr.detectChanges();
    });

    const qrSub = this.whatsappService.onQrCodeGenerated.subscribe((qrText) => {
      this.status = 'DISCONNECTED';
      this.connectedPhone = null;
      void this.generateNativeQr(qrText);
      this.cdr.detectChanges();
    });

    this.subs.push(statusSub, qrSub);
  }

  private loadInitialStatus() {
    const httpSub = this.whatsappService.getInitialStatus().subscribe({
      next: (res) => {
        this.status = res.status;
        this.connectedPhone = res.connectedPhone || null;
        if (res.qr) {
          void this.generateNativeQr(res.qr);
        } else {
          this.qrCodeDataUrl = '';
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al obtener estado inicial de WhatsApp:', err);
        this.status = 'DISCONNECTED';
        this.cdr.detectChanges();
      },
    });
    this.subs.push(httpSub);
  }

  async generateNativeQr(qrText: string) {
    try {
      this.qrCodeDataUrl = await QRCode.toDataURL(qrText, {
        width: 260,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });
      this.cdr.detectChanges();
    } catch (err) {
      console.error('Error generando el código QR nativo:', err);
    }
  }

  sendTestMessage() {
    if (this.sendingTest) return;

    const cleaned = this.testPhoneInput.trim();
    if (cleaned && !/^\+?[0-9]{9,15}$/.test(cleaned)) {
      this.snackBar.open(
        'Ingresa un número válido (ej. 987654321) o déjalo vacío para enviártelo a ti mismo.',
        'Cerrar',
        { duration: 4000 },
      );
      return;
    }

    this.sendingTest = true;
    this.cdr.detectChanges();

    const sub = this.whatsappService.sendTestMessage(cleaned || undefined).subscribe({
      next: (res) => {
        this.sendingTest = false;
        this.cdr.detectChanges();
        this.snackBar.open(res.message || '¡Mensaje de prueba enviado!', 'Cerrar', {
          duration: 4000,
        });
      },
      error: (err) => {
        this.sendingTest = false;
        this.cdr.detectChanges();
        this.snackBar.open(
          extractApiErrorMessage(err, 'No se pudo enviar el mensaje de prueba.'),
          'Cerrar',
          { duration: 4500 },
        );
      },
    });
    this.subs.push(sub);
  }

  onLogout() {
    this.status = 'LOADING';
    this.qrCodeDataUrl = '';
    this.connectedPhone = null;
    this.cdr.detectChanges();

    const logoutSub = this.whatsappService.logoutSession().subscribe({
      next: () => {
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cerrar sesión de WhatsApp:', err);
        this.status = 'CONNECTED';
        this.cdr.detectChanges();
      },
    });
    this.subs.push(logoutSub);
  }

  ngOnDestroy() {
    this.subs.forEach((s) => s.unsubscribe());
    this.whatsappService.disconnectSocket();
  }
}
