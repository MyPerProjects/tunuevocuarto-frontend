import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

export type WhatsappConnectionStatus = 'DISCONNECTED' | 'LOADING' | 'CONNECTED';

export interface WhatsappStatusResponse {
  status: WhatsappConnectionStatus;
  qr: string;
  connectedPhone?: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class WhatsappService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/whatsapp`;

  private socket!: Socket;
  private qrSubject = new Subject<string>();
  private statusSubject = new Subject<WhatsappConnectionStatus>();
  private connectionErrorSubject = new Subject<string>();

  constructor() {
    this.socket = io(`${environment.apiUrl}/whatsapp`, {
      autoConnect: false,
      transports: ['websocket'],
      auth: (cb) => {
        cb({ token: localStorage.getItem('access_token') });
      },
    });

    this.listenToSocketEvents();
  }

  connectSocket() {
    if (!this.socket.connected) {
      this.socket.connect();
    }
  }

  disconnectSocket() {
    if (this.socket.connected) {
      this.socket.disconnect();
    }
  }

  private listenToSocketEvents() {
    this.socket.on('qr_code', (data: { userId: number; qr: string }) => {
      const currentUserId = parseInt(localStorage.getItem('user_id') || '0', 10);
      if (data.userId === currentUserId) {
        this.qrSubject.next(data.qr);
      }
    });

    this.socket.on(
      'connection_status',
      (data: { userId: number; status: WhatsappConnectionStatus }) => {
        const currentUserId = parseInt(localStorage.getItem('user_id') || '0', 10);
        if (data.userId === currentUserId) {
          this.statusSubject.next(data.status);
        }
      },
    );

    this.socket.on('connect_error', (err: Error) => {
      console.error('Error en conexión WebSocket de WhatsApp:', err.message);
      this.connectionErrorSubject.next(err.message);
    });
  }

  get onQrCodeGenerated(): Observable<string> {
    return this.qrSubject.asObservable();
  }

  get onStatusChanged(): Observable<WhatsappConnectionStatus> {
    return this.statusSubject.asObservable();
  }

  get onConnectionError(): Observable<string> {
    return this.connectionErrorSubject.asObservable();
  }

  getInitialStatus(): Observable<WhatsappStatusResponse> {
    return this.http.get<WhatsappStatusResponse>(`${this.API_URL}/status`);
  }

  sendTestMessage(phoneNumber?: string): Observable<{ message: string; to: string }> {
    return this.http.post<{ message: string; to: string }>(
      `${this.API_URL}/test-message`,
      phoneNumber ? { phoneNumber } : {},
    );
  }

  logoutSession(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.API_URL}/logout`, {});
  }
}
