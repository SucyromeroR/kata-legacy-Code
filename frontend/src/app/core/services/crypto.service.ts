import { inject, Injectable, InjectionToken } from '@angular/core';
import { CompactEncrypt, compactDecrypt, exportJWK, generateKeyPair, importJWK, type JWK } from 'jose';
import { environment } from '../../../environments/environment';

export const SERVER_PUBLIC_KEY = new InjectionToken<JWK>('Llave pública del servidor', {
  providedIn: 'root',
  factory: () => environment.publicKey,
});

export interface SealedRequest {
  readonly payload: string;
  /** Solo esta petición puede descifrar su respuesta. */
  open(payload: string): Promise<unknown>;
}

@Injectable({ providedIn: 'root' })
export class CryptoService {
  private readonly serverKey = inject(SERVER_PUBLIC_KEY);

  async seal(content: object): Promise<SealedRequest> {
    // Par nuevo en cada petición; la llave privada no se puede extraer del navegador.
    const client = await generateKeyPair('ECDH-ES', { crv: 'P-256', extractable: false });
    const text = JSON.stringify({ ...content, clientPublicKey: await exportJWK(client.publicKey) });
    const payload = await new CompactEncrypt(new TextEncoder().encode(text))
      .setProtectedHeader({ alg: 'RSA-OAEP-256', enc: 'A256GCM' })
      .encrypt(await importJWK(this.serverKey, 'RSA-OAEP-256'));

    const open = async (response: string): Promise<unknown> => {
      const { plaintext } = await compactDecrypt(response, client.privateKey, {
        keyManagementAlgorithms: ['ECDH-ES'],
        contentEncryptionAlgorithms: ['A256GCM'],
      });
      return JSON.parse(new TextDecoder().decode(plaintext));
    };
    return { payload, open };
  }
}
