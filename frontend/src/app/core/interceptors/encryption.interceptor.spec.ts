import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompactEncrypt, compactDecrypt, exportJWK, generateKeyPair, importJWK } from 'jose';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SERVER_PUBLIC_KEY } from '../services/crypto.service';
import { MigrationService } from '../services/migration.service';
import { encryptionInterceptor } from './encryption.interceptor';

describe('encryptionInterceptor', () => {
  // jsdom reemplaza Uint8Array por uno distinto al que usa el cifrado de Node.
  beforeEach(() => vi.stubGlobal('Uint8Array', new TextEncoder().encode('').constructor));
  afterEach(() => vi.unstubAllGlobals());

  it('cifra la petición y descifra la respuesta', async () => {
    const server = await generateKeyPair('RSA-OAEP-256');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([encryptionInterceptor])),
        provideHttpClientTesting(),
        { provide: SERVER_PUBLIC_KEY, useValue: await exportJWK(server.publicKey) },
      ],
    });
    const backend = TestBed.inject(HttpTestingController);
    const response = firstValueFrom(TestBed.inject(MigrationService).migrate('DATO CONFIDENCIAL', 'node'));

    const call = await vi.waitFor(() => backend.expectOne(`${environment.apiUrl}/api/migrations`));
    expect(Object.keys(call.request.body)).toEqual(['payload']);
    expect(JSON.stringify(call.request.body)).not.toContain('CONFIDENCIAL');

    const { plaintext } = await compactDecrypt(call.request.body.payload, server.privateKey);
    const content = JSON.parse(new TextDecoder().decode(plaintext));
    expect(content).toMatchObject({ source: 'DATO CONFIDENCIAL', target: 'node' });
    expect(content.clientPublicKey.d).toBeUndefined();

    const payload = await new CompactEncrypt(new TextEncoder().encode('{"code":"a = 1;"}'))
      .setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM' })
      .encrypt(await importJWK(content.clientPublicKey, 'ECDH-ES'));
    call.flush({ payload });
    expect((await response).code).toBe('a = 1;');
  });
});
