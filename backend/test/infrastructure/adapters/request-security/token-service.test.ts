import { expect } from 'chai';
import { SignJWT, UnsecuredJWT } from 'jose';
import { TokenService } from '../../../../src/infrastructure/adapters/request-security/token-service';

const SECRET = 'x'.repeat(32);
const service = new TokenService('demo', { get: async (name) => (name === 'JWT_SECRET' ? SECRET : 'clave') });
const status = (action: Promise<unknown>) => action.then(() => 200, (error) => error.status);

describe('login y token', () => {
  it('emite un token que luego acepta', async () => {
    const token = await service.login('demo', 'clave');
    expect(await status(service.verify(`Bearer ${token}`))).to.equal(200);
  });
  it('rechaza credenciales incorrectas', async () => {
    expect(await status(service.login('demo', 'otra'))).to.equal(401);
    expect(await status(service.login('otro', 'clave'))).to.equal(401);
  });
  it('rechaza una petición sin token o con uno alterado', async () => {
    const token = await service.login('demo', 'clave');
    for (const header of [undefined, '', 'Bearer ', token, `Bearer ${token}x`, `Basic ${token}`]) {
      expect(await status(service.verify(header)), String(header)).to.equal(401);
    }
  });
  it('rechaza un token vencido, de otro emisor o sin firma', async () => {
    const build = (issuer: string, expires: string) =>
      new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject('demo').setIssuer(issuer).setAudience('legacy2modern-web')
        .setExpirationTime(expires).sign(new TextEncoder().encode(SECRET));
    const unsigned = new UnsecuredJWT({ sub: 'demo' }).setIssuer('legacy2modern').setAudience('legacy2modern-web').setExpirationTime('1h').encode();
    expect(await status(service.verify(`Bearer ${await build('legacy2modern', '1h')}`))).to.equal(200);
    for (const token of [await build('legacy2modern', '-1h'), await build('otro', '1h'), unsigned]) {
      expect(await status(service.verify(`Bearer ${token}`))).to.equal(401);
    }
  });
  it('no funciona con un secreto débil', async () => {
    const weak = new TokenService('demo', { get: async () => 'corto' });
    expect(await status(weak.login('demo', 'corto'))).to.equal(undefined);
  });
});
