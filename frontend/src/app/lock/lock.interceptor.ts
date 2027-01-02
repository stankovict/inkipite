import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { LockState } from './lock-state';

/**
 * The server turns every request away with 401 once the books are locked (after a long pause,
 * or when the app was opened anew). Then the lock screen comes up over whatever was open,
 * and after the password everything is where it was.
 */
export const lockInterceptor: HttpInterceptorFn = (request, next) => {
  const lock = inject(LockState);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !request.url.includes('/api/v1/lock')) {
        lock.state.set('locked');
      }
      return throwError(() => error);
    }),
  );
};
