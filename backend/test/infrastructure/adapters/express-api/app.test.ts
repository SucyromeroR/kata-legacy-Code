import { expect } from 'chai';
import request from 'supertest';
import { createApp } from '../../../../src/infrastructure/adapters/express-api/app';

describe('GET /health', () => {
  it('responde 200 con estado ok', async () => {
    const response = await request(createApp()).get('/health');

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal({ status: 'ok' });
  });
});
