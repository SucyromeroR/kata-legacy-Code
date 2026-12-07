import { expect } from 'chai';
import { CompactEncrypt, compactDecrypt, exportJWK, exportPKCS8, generateKeyPair, type CryptoKey } from 'jose';
import { InvalidRequestError } from '../../../../src/application/errors/application-errors';
import { JweEncryption } from '../../../../src/infrastructure/adapters/encryption/jwe.encryption';

const rejects = (action: Promise<unknown>) => action.then(() => false, (error) => error instanceof InvalidRequestError);

describe('cifrado JWE', () => {
  let encryption: JweEncryption;
  let publicKey: CryptoKey;
  const seal = (text: string, enc = 'A256GCM') =>
    new CompactEncrypt(new TextEncoder().encode(text)).setProtectedHeader({ alg: 'RSA-OAEP-256', enc }).encrypt(publicKey);

  before(async () => {
    const pair = await generateKeyPair('RSA-OAEP-256', { extractable: true });
    publicKey = pair.publicKey;
    const pem = await exportPKCS8(pair.privateKey);
    encryption = new JweEncryption({ get: async () => Buffer.from(pem).toString('base64') });
  });

  it('descifra lo que cifró el cliente', async () => {
    expect(await encryption.decryptRequest(await seal('hola ñ'))).to.equal('hola ñ');
  });
  it('cifra la respuesta para que solo el cliente la lea', async () => {
    const client = await generateKeyPair('ECDH-ES', { crv: 'P-256', extractable: false });
    const jwe = await encryption.encryptResponse('secreto', await exportJWK(client.publicKey));
    expect(jwe).not.to.contain('secreto');
    const { plaintext } = await compactDecrypt(jwe, client.privateKey);
    expect(new TextDecoder().decode(plaintext)).to.equal('secreto');
  });
  it('rechaza un mensaje alterado', async () => {
    const parts = (await seal('hola')).split('.');
    parts[3] = (parts[3]![0] === 'A' ? 'B' : 'A') + parts[3]!.slice(1);
    expect(await rejects(encryption.decryptRequest(parts.join('.')))).to.equal(true);
    expect(await rejects(encryption.decryptRequest('basura'))).to.equal(true);
  });
  it('rechaza un algoritmo no permitido', async () => {
    expect(await rejects(encryption.decryptRequest(await seal('hola', 'A128GCM')))).to.equal(true);
  });
  it('rechaza una llave de cliente inválida', async () => {
    for (const key of [undefined, null, 'x', {}, { kty: 'EC', crv: 'P-256', x: 'AA', y: 'AA' }, { kty: 'oct', k: 'AA' }]) {
      expect(await rejects(encryption.encryptResponse('hola', key)), JSON.stringify(key)).to.equal(true);
    }
  });
});
