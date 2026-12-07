import { expect } from 'chai';
import { SignJWT, UnsecuredJWT } from 'jose';
import { AuthenticationError } from '../../../../src/application/errors/application-errors';
import { TokenService } from '../../../../src/infrastructure/adapters/request-security/token-service';

const SECRET = 'x'.repeat(32);
const service = new TokenService('demo', { get: async (name) => (name === 'JWT_SECRET' ? SECRET : 'clave') });
const outcome = (action: Promise<unknown>) => action.then(() => 'ok', (error) => (error instanceof AuthenticationError ? 'rechazado' : 'error'));

describe('login y token', () => {
  it('emite un token que luego acepta', async () => {
    const token = await service.login('demo', 'clave');
    expect(await outcome(service.verify(token))).to.equal('ok');
  });
  it('rechaza credenciales incorrectas', async () => {
    expect(await outcome(service.login('demo', 'otra'))).to.equal('rechazado');
    expect(await outcome(service.login('otro', 'clave'))).to.equal('rechazado');
  });
  it('rechaza una petición sin token o con uno alterado', async () => {
    const token = await service.login('demo', 'clave');
    for (const invalid of [undefined, '', `${token}x`]) {
      expect(await outcome(service.verify(invalid)), String(invalid)).to.equal('rechazado');
    }
  });
  it('rechaza un token vencido, de otro emisor o sin firma', async () => {
    const build = (issuer: string, expires: string) =>
      new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject('demo').setIssuer(issuer).setAudience('legacy2modern-web')
        .setExpirationTime(expires).sign(new TextEncoder().encode(SECRET));
    const unsigned = new UnsecuredJWT({ sub: 'demo' }).setIssuer('legacy2modern').setAudience('legacy2modern-web').setExpirationTime('1h').encode();
    expect(await outcome(service.verify(await build('legacy2modern', '1h')))).to.equal('ok');
    for (const token of [await build('legacy2modern', '-1h'), await build('otro', '1h'), unsigned]) {
      expect(await outcome(service.verify(token))).to.equal('rechazado');
    }
  });
  it('no funciona con un secreto débil', async () => {
    const weak = new TokenService('demo', { get: async () => 'corto' });
    expect(await outcome(weak.login('demo', 'corto'))).to.equal('error');
  });
});
