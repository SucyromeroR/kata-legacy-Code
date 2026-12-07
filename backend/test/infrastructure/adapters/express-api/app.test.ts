import { expect } from 'chai';
import { CompactEncrypt, compactDecrypt, exportJWK, exportPKCS8, generateKeyPair, type GenerateKeyPairResult } from 'jose';
import sinon from 'sinon';
import request from 'supertest';
import { createMigrateCode } from '../../../../src/infrastructure/composition-root';
import { ApiController } from '../../../../src/infrastructure/adapters/api/api-controller';
import { JweEncryption } from '../../../../src/infrastructure/adapters/encryption/jwe.encryption';
import { createApp } from '../../../../src/infrastructure/adapters/express-api/app';
import { TokenService } from '../../../../src/infrastructure/adapters/request-security/token-service';

const logger = { log: sinon.stub() };
const password = 'x'.repeat(32);
let privateKey: string;
const secrets = { get: async (name: string) => (name === 'JWE_PRIVATE_KEY' ? privateKey : password) };
const tokens = new TokenService('demo', secrets);
const encryption = new JweEncryption(secrets);
const config = { corsOrigin: 'http://localhost:4300', trustedProxies: 0 };
const controller = new ApiController(createMigrateCode(logger), tokens, encryption, logger);
const app = createApp(controller, config);

let bearer: string;
let server: GenerateKeyPairResult;
let client: GenerateKeyPairResult;
const sendRaw = (body: object, target = app) => request(target).post('/api/migrations').set('Authorization', bearer).send(body);
const post = async (content: object, target = app) => {
  const text = JSON.stringify({ ...content, clientPublicKey: await exportJWK(client.publicKey) });
  const payload = await new CompactEncrypt(new TextEncoder().encode(text))
    .setProtectedHeader({ alg: 'RSA-OAEP-256', enc: 'A256GCM' })
    .encrypt(server.publicKey);
  return sendRaw({ payload }, target);
};

describe('API', () => {
  before(async () => {
    server = await generateKeyPair('RSA-OAEP-256', { extractable: true });
    client = await generateKeyPair('ECDH-ES', { crv: 'P-256' });
    privateKey = Buffer.from(await exportPKCS8(server.privateKey)).toString('base64');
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
    expect(Object.keys(response.body)).to.deep.equal(['payload']);
    const { plaintext } = await compactDecrypt(response.body.payload, client.privateKey);
    expect(JSON.parse(new TextDecoder().decode(plaintext)).code).to.equal('a = 1;\n');
  });
  for (const body of [{}, { source: '', target: 'node' }, { source: 5, target: 'node' }, { source: 'MOVE 1 TO A', target: 'x' }]) {
    it(`responde 400 a ${JSON.stringify(body)}`, async () => expect((await post(body)).status).to.equal(400));
  }
  it('responde 400 a un JSON roto', async () => {
    const response = await request(app).post('/api/migrations').type('json').send('{roto');
    expect(response.status).to.equal(400);
    expect(response.text).not.to.contain('SyntaxError');
  });
  it('responde 400 a código sin cifrar o alterado', async () => {
    expect((await sendRaw({ source: 'MOVE 1 TO A', target: 'node' })).status).to.equal(400);
    expect((await sendRaw({ payload: 'a.b.c.d.e' })).status).to.equal(400);
  });
  it('acepta el tamaño máximo de código y responde 413 si el cuerpo lo excede', async () => {
    const line = 'DISPLAY "' + 'A'.repeat(90) + '"\n';
    expect((await post({ source: line.repeat(Math.floor(102_400 / line.length)), target: 'node' })).status).to.equal(200);
    expect((await post({ source: 'A'.repeat(200_000), target: 'node' })).status).to.equal(413);
  });
  it('responde 401 sin token', async () => {
    const response = await request(app).post('/api/migrations').send({ source: 'MOVE 1 TO A', target: 'node' });
    expect(response.status).to.equal(401);
    for (const header of [bearer.replace('Bearer', 'Basic'), bearer.replace('Bearer ', '')]) {
      expect((await request(app).post('/api/migrations').set('Authorization', header).send({})).status).to.equal(401);
    }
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
    expect(response.headers['access-control-allow-origin']).to.equal('http://localhost:4300');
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
    for (let i = 0; i < 60; i++) await sendRaw({}, limited);
    expect((await sendRaw({}, limited)).status).to.equal(429);
  });
  it('responde 404 a una ruta desconocida', async () => {
    expect((await request(app).get('/otra')).status).to.equal(404);
  });
  it('no revela detalles de un error interno', async () => {
    const broken = new ApiController({ execute: () => { throw new Error('detalle interno'); } }, tokens, encryption, logger);
    const response = await post({ source: 'X', target: 'node' }, createApp(broken, config));
    expect(response.status).to.equal(500);
    expect(response.text).not.to.match(/detalle|at /);
  });
});
