import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { AuthService } from './auth.service';

describe('AuthService y authInterceptor', () => {
  let auth: AuthService;
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  function login() {
    auth.login('demo', 'clave').subscribe();
    backend.expectOne(`${environment.apiUrl}/api/auth/login`).flush({ token: 'abc' });
  }

  it('guarda la sesión y envía el token al API', () => {
    expect(auth.loggedIn()).toBe(false);
    login();
    expect(auth.loggedIn()).toBe(true);

    http.get(`${environment.apiUrl}/x`).subscribe();
    const call = backend.expectOne(`${environment.apiUrl}/x`);
    expect(call.request.headers.get('Authorization')).toBe('Bearer abc');
    call.flush({});
  });

  it('no envía el token a otros sitios', () => {
    login();
    for (const url of ['https://otro.example/x', `${environment.apiUrl}.otro.example/x`]) {
      http.get(url).subscribe();
      const call = backend.expectOne(url);
      expect(call.request.headers.has('Authorization')).toBe(false);
      call.flush({});
    }
  });

  it('cierra la sesión si el API responde 401', () => {
    login();
    http.get(`${environment.apiUrl}/x`).subscribe({ error: () => {} });
    backend.expectOne(`${environment.apiUrl}/x`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.loggedIn()).toBe(false);
  });
});
