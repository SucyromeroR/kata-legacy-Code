import { CompactEncrypt, compactDecrypt, importJWK, importPKCS8, type CryptoKey, type JWK } from 'jose';
import { InvalidRequestError } from '../../../application/errors/application-errors';
import type { EncryptionPort } from '../../../application/ports/encryption.port';
import type { SecretsPort } from '../../../application/ports/secrets.port';

/** JWE (RFC 7516): petición con RSA-OAEP-256 y respuesta con ECDH-ES, ambas con A256GCM. */
export class JweEncryption implements EncryptionPort {
  private privateKey: CryptoKey | null = null;

  constructor(private readonly secrets: SecretsPort) {}

  async decryptRequest(message: string): Promise<string> {
    const key = await this.loadPrivateKey();
    try {
      const { plaintext } = await compactDecrypt(message, key, {
        keyManagementAlgorithms: ['RSA-OAEP-256'],
        contentEncryptionAlgorithms: ['A256GCM'],
      });
      return new TextDecoder().decode(plaintext);
    } catch {
      throw new InvalidRequestError('No se pudo descifrar la petición.');
    }
  }

  async encryptResponse(text: string, clientPublicKey: unknown): Promise<string> {
    const key = await importClientKey(clientPublicKey);
    return new CompactEncrypt(new TextEncoder().encode(text)).setProtectedHeader({ alg: 'ECDH-ES', enc: 'A256GCM' }).encrypt(key);
  }

  private async loadPrivateKey(): Promise<CryptoKey> {
    if (!this.privateKey) {
      const pem = Buffer.from(await this.secrets.get('JWE_PRIVATE_KEY'), 'base64').toString('utf8');
      this.privateKey = await importPKCS8(pem, 'RSA-OAEP-256');
    }
    return this.privateKey;
  }
}

async function importClientKey(value: unknown): Promise<CryptoKey> {
  try {
    const { kty, crv, x, y } = value as JWK;
    if (kty !== 'EC' || crv !== 'P-256' || typeof x !== 'string' || typeof y !== 'string') throw new TypeError();
    return (await importJWK({ kty, crv, x, y }, 'ECDH-ES')) as CryptoKey;
  } catch {
    throw new InvalidRequestError('La llave pública del cliente no es válida.');
  }
}
