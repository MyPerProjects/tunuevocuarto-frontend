import { Tenant } from './tenant.model';

export interface LeasePayment {
  id: number;
  periodYear: number;
  periodMonth: number;
  amount: number;
  dueDate: string;
  status: 'pendiente' | 'pagado';
  paidAt?: string | null;
  createdAt: string;
}

export interface Lease {
  id: number;
  startDate: string;
  terminatedAt?: string;
  status: 'activo' | 'finalizado';
  paymentStatus: 'al_dia' | 'pendiente';
  monthlyRent: number;
  createdAt: string;
  tenant?: Tenant;
  unit?: {
    id: number;
    unitNumber: string;
    type: string;
    floor?: {
      level: number;
      property?: {
        id: number;
        name: string;
      };
    };
  };
}
