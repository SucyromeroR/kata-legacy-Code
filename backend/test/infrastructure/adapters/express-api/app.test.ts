import { expect } from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import { createMigrateCode } from '../../../../src/infrastructure/composition-root';
import { ApiController } from '../../../../src/infrastructure/adapters/api/api-controller';
import { createApp } from '../../../../src/infrastructure/adapters/express-api/app';
import { TokenService } from '../../../../src/infrastructure/adapters/request-security/token-service';

const logger = { log: sinon.stub() };
const tokens = new TokenService('demo', { get: async () => 'x'.repeat(32) });
const config = { corsOrigin: 'http://localhost:4200', trustedProxies: 0 };
const controller = new ApiController(createMigrateCode(logger), tokens, logger);
const app = createApp(controller, config);
let bearer: string;
const post = (body: object, target = app) => request(target).post('/api/migrations').set('Authorization', bearer).send(body);

describe('API', () => {
  before(async () => {
    const response = await request(app).post('/api/auth/login').send({ username: 'demo', password: 'x'.repeat(32) });
    expect(response.status).to.equal(200);
    bearer = `Bearer ${response.body.token}`;
  });

  it('GET /health responde ok', async () => {
    const response = await request(app).get('/health');
    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal({ status: 'ok' });
  });
  it('migra código', async () => {
    const response = await post({ source: 'MOVE 1 TO A', target: 'node' });
    expect(response.status).to.equal(200);
    expect(response.body.code).to.equal('a = 1;\n');
  });
  for (const body of [{}, { source: '', target: 'node' }, { source: 5, target: 'node' }, { source: 'MOVE 1 TO A', target: 'x' }]) {
    it(`responde 400 a ${JSON.stringify(body)}`, async () => expect((await post(body)).status).to.equal(400));
  }
  it('responde 400 a un JSON roto', async () => {
    const response = await request(app).post('/api/migrations').type('json').send('{roto');
    expect(response.status).to.equal(400);
    expect(response.text).not.to.contain('SyntaxError');
  });
  it('responde 413 a un cuerpo enorme', async () => {
    expect((await post({ source: 'A'.repeat(200_000), target: 'node' })).status).to.equal(413);
  });
  it('responde 401 sin token', async () => {
    const response = await request(app).post('/api/migrations').send({ source: 'MOVE 1 TO A', target: 'node' });
    expect(response.status).to.equal(401);
  });
  it('responde 401 a credenciales incorrectas y 400 si faltan', async () => {
    const login = (body: object) => request(app).post('/api/auth/login').send(body);
    expect((await login({ username: 'demo', password: 'no' })).status).to.equal(401);
    expect((await login({ username: 'demo' })).status).to.equal(400);
  });
  it('envía cabeceras de seguridad', async () => {
    const { headers } = await request(app).get('/health');
    expect(headers).to.include({ 'x-content-type-options': 'nosniff' });
    expect(headers).not.to.have.property('x-powered-by');
  });
  it('solo permite el origen del frontend', async () => {
    const response = await request(app).get('/health').set('Origin', 'https://otro.example');
    expect(response.headers['access-control-allow-origin']).to.equal('http://localhost:4200');
  });
  it('limita los intentos de login', async () => {
    const limited = createApp(controller, config);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await request(limited).post('/api/auth/login').send({ username: 'demo', password: 'no' })).status);
    }
    expect(statuses).to.deep.equal([...Array<number>(10).fill(401), 429]);
  });
  it('limita las migraciones por minuto', async () => {
    const limited = createApp(controller, config);
    for (let i = 0; i < 60; i++) await post({}, limited);
    expect((await post({}, limited)).status).to.equal(429);
  });
  it('responde 404 a una ruta desconocida', async () => {
    expect((await request(app).get('/otra')).status).to.equal(404);
  });
  it('no revela detalles de un error interno', async () => {
    const broken = new ApiController({ execute: () => { throw new Error('detalle interno'); } }, tokens, logger);
    const response = await post({ source: 'X', target: 'node' }, createApp(broken, config));
    expect(response.status).to.equal(500);
    expect(response.text).not.to.match(/detalle|at /);
  });
});
