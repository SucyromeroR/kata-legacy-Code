import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

/** El token vive solo en memoria: se pierde al recargar y no queda al alcance de otros scripts. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly currentToken = signal<string | null>(null);

  readonly token = this.currentToken.asReadonly();
  readonly loggedIn = computed(() => this.currentToken() !== null);

  login(username: string, password: string): Observable<void> {
    return this.http.post<{ token: string }>(`${environment.apiUrl}/api/auth/login`, { username, password }).pipe(
      tap(({ token }) => this.currentToken.set(token)),
      map(() => undefined),
    );
  }

  logout(): void {
    this.currentToken.set(null);
  }
}
