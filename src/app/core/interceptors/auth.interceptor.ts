import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { clearAuthSession } from '../utils/jwt.util';

let handlingUnauthorized = false;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const snackBar = inject(MatSnackBar);

  const token = localStorage.getItem('access_token');
  const authReq = token
    ? req.clone({
        setHeaders: { Authorization: `Bearer ${token}` },
      })
    : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        clearAuthSession();

        if (!handlingUnauthorized) {
          handlingUnauthorized = true;
          snackBar.open('Tu sesión expiró. Vuelve a iniciar sesión.', 'Cerrar', {
            duration: 4000,
          });
          void router.navigate(['/welcome']).finally(() => {
            setTimeout(() => {
              handlingUnauthorized = false;
            }, 1500);
          });
        }
      }

      return throwError(() => error);
    }),
  );
};
