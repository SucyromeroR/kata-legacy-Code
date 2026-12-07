import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { expect } from 'chai';
import type { ApiController, ApiRequest } from '../../../../src/infrastructure/adapters/api/api-controller';
import { createHandler } from '../../../../src/infrastructure/adapters/aws-lambda/handler';

let received: ApiRequest;
const reply = (name: string) => async (request: ApiRequest) => {
  received = request;
  return { status: 200, body: { name } };
};
const controller = { login: reply('login'), migrate: reply('migrate') } as unknown as ApiController;

const event = (method: string, path: string, body?: string, extra: object = {}) =>
  ({
    rawPath: path,
    body,
    headers: { authorization: 'Bearer t' },
    isBase64Encoded: false,
    requestContext: { requestId: 'req-9', http: { method } },
    ...extra,
  }) as unknown as APIGatewayProxyEventV2;
const invoke = (...args: Parameters<typeof event>) => createHandler(async () => controller)(event(...args));

describe('Lambda', () => {
  it('dirige cada ruta al controlador', async () => {
    expect(JSON.parse((await invoke('POST', '/api/auth/login', '{}')).body)).to.deep.equal({ name: 'login' });
    expect(JSON.parse((await invoke('POST', '/api/migrations', '{"a":1}')).body)).to.deep.equal({ name: 'migrate' });
    expect(received).to.deep.equal({ requestId: 'req-9', authorization: 'Bearer t', body: { a: 1 } });
  });
  it('acepta un cuerpo en base64', async () => {
    await invoke('POST', '/api/migrations', Buffer.from('{"b":2}').toString('base64'), { isBase64Encoded: true });
    expect(received.body).to.deep.equal({ b: 2 });
  });
  it('responde health, 404, 400 y 413', async () => {
    expect((await invoke('GET', '/health')).statusCode).to.equal(200);
    expect((await invoke('GET', '/api/migrations')).statusCode).to.equal(404);
    expect((await invoke('POST', '/api/migrations', '{roto')).statusCode).to.equal(400);
    expect((await invoke('POST', '/api/migrations', 'x'.repeat(160_000))).statusCode).to.equal(413);
  });
  it('responde 500 sin detalles si no puede arrancar', async () => {
    const handler = createHandler(async () => {
      throw new Error('detalle');
    });
    const response = await handler(event('POST', '/api/migrations', '{}'));
    expect(response.statusCode).to.equal(500);
    expect(response.body).not.to.contain('detalle');
  });
});
