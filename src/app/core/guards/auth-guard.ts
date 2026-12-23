import { inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, CanActivateFn } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { clearAuthSession, decodeJwtPayload, isTokenValid } from '../utils/jwt.util';

export const authGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const http = inject(HttpClient);

  // 1. Si llega un código temporal de un solo uso tras Google OAuth, lo canjeamos vía POST
  const codeInUrl = route.queryParamMap.get('code');

  if (codeInUrl) {
    return http
      .post<{ access_token: string }>(`${environment.apiUrl}/auth/exchange`, {
        code: codeInUrl,
      })
      .pipe(
        map((res) => {
          const token = res?.access_token;
          if (!isTokenValid(token)) {
            clearAuthSession();
            void router.navigate(['/welcome']);
            return false;
          }

          localStorage.setItem('access_token', token);
          const payload = decodeJwtPayload(token);
          if (payload?.sub) {
            localStorage.setItem('user_id', String(payload.sub));
          }

          const urlSinParams = state.url.split('?')[0];
          void router.navigate([urlSinParams], {
            queryParams: { code: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
          return true;
        }),
        catchError(() => {
          clearAuthSession();
          void router.navigate(['/welcome']);
          return of(false);
        }),
      );
  }

  // 2. Validamos el token guardado en LocalStorage (incluyendo fecha de expiración)
  const tokenInStorage = localStorage.getItem('access_token');

  if (isTokenValid(tokenInStorage)) {
    if (!localStorage.getItem('user_id') && tokenInStorage) {
      const payload = decodeJwtPayload(tokenInStorage);
      if (payload?.sub) {
        localStorage.setItem('user_id', String(payload.sub));
      }
    }
    return true;
  }

  // Si no hay token o ya expiró, limpiamos la sesión y mandamos al login
  clearAuthSession();
  void router.navigate(['/welcome']);
  return false;
};
