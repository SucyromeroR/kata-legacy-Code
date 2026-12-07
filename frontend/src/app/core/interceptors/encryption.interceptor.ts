import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, of, switchMap } from 'rxjs';
import { CryptoService } from '../services/crypto.service';
import { MIGRATIONS_URL } from '../services/migration.service';

/** Cifra el código antes de enviarlo y descifra el resultado. */
export const encryptionInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.url !== MIGRATIONS_URL) return next(request);

  return from(inject(CryptoService).seal(request.body as object)).pipe(
    switchMap((sealed) =>
      next(request.clone({ body: { payload: sealed.payload } })).pipe(
        switchMap((event) =>
          event instanceof HttpResponse
            ? from(sealed.open((event.body as { payload: string }).payload)).pipe(switchMap((body) => of(event.clone({ body }))))
            : of(event),
        ),
      ),
    ),
  );
};
