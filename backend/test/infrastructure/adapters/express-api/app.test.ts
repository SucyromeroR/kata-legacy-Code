import { expect } from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import { createMigrateCode } from '../../../../src/infrastructure/composition-root';
import { ApiController } from '../../../../src/infrastructure/adapters/api/api-controller';
import { createApp } from '../../../../src/infrastructure/adapters/express-api/app';

const logger = { log: sinon.stub() };
const app = createApp(new ApiController(createMigrateCode(logger), logger));
const post = (body: object) => request(app).post('/api/migrations').send(body);

describe('API', () => {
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
  it('responde 404 a una ruta desconocida', async () => {
    expect((await request(app).get('/otra')).status).to.equal(404);
  });
  it('no revela detalles de un error interno', async () => {
    const broken = new ApiController({ execute: () => { throw new Error('detalle interno'); } }, logger);
    const response = await request(createApp(broken)).post('/api/migrations').send({ source: 'X', target: 'node' });
    expect(response.status).to.equal(500);
    expect(response.text).not.to.match(/detalle|at /);
  });
});
