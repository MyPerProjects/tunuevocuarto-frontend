import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable } from 'rxjs';
import { Lease, LeasePayment } from '../models/lease.model';

@Injectable({
  providedIn: 'root',
})
export class LeaseService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.apiUrl}/leases`;

  getAll(propertyId?: number, status?: string, paymentStatus?: string): Observable<Lease[]> {
    let params = new HttpParams();
    if (propertyId) params = params.set('propertyId', propertyId.toString());
    if (status) params = params.set('status', status);
    if (paymentStatus) params = params.set('paymentStatus', paymentStatus);

    return this.http.get<Lease[]>(this.API_URL, { params });
  }

  getPayments(leaseId: number): Observable<LeasePayment[]> {
    return this.http.get<LeasePayment[]>(`${this.API_URL}/${leaseId}/payments`);
  }

  create(leaseData: {
    tenantId: number;
    unitId: number;
    startDate: string;
    monthlyRent: number;
  }): Observable<Lease> {
    return this.http.post<Lease>(this.API_URL, leaseData);
  }

  updatePaymentStatus(leaseId: number, status: 'al_dia' | 'pendiente'): Observable<Lease> {
    return this.http.patch<Lease>(`${this.API_URL}/${leaseId}/payment-status?status=${status}`, {});
  }

  sendReminder(leaseId: number): Observable<{ sent: boolean; message: string }> {
    return this.http.post<{ sent: boolean; message: string }>(
      `${this.API_URL}/${leaseId}/remind`,
      {},
    );
  }

  terminate(leaseId: number): Observable<Lease> {
    return this.http.patch<Lease>(`${this.API_URL}/${leaseId}/terminate`, {});
  }

  delete(leaseId: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${leaseId}`);
  }
}
