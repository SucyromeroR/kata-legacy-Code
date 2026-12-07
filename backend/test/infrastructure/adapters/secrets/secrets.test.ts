import { expect } from 'chai';
import sinon from 'sinon';
import { AwsSecrets } from '../../../../src/infrastructure/adapters/secrets/aws.secrets';
import { EnvSecrets } from '../../../../src/infrastructure/adapters/secrets/env.secrets';

const fails = (action: Promise<unknown>) => action.then(() => false, () => true);

describe('secretos', () => {
  afterEach(() => sinon.restore());

  it('AWS: lee el secreto una sola vez', async () => {
    const send = sinon.stub().resolves({ SecretString: '{"JWT_SECRET":"ejemplo"}' });
    const secrets = new AwsSecrets('id-ejemplo', { send });
    expect(await secrets.get('JWT_SECRET')).to.equal('ejemplo');
    expect(await fails(secrets.get('DEMO_PASSWORD'))).to.equal(true);
    sinon.assert.calledOnce(send);
  });
  it('AWS: reintenta después de un fallo', async () => {
    const send = sinon.stub().onFirstCall().rejects(new Error('red')).onSecondCall().resolves({ SecretString: '{"JWT_SECRET":"ejemplo"}' });
    const secrets = new AwsSecrets('id-ejemplo', { send });
    expect(await fails(secrets.get('JWT_SECRET'))).to.equal(true);
    expect(await secrets.get('JWT_SECRET')).to.equal('ejemplo');
  });
  it('entorno: lee la variable y falla si no existe', async () => {
    sinon.stub(process, 'env').value({ JWT_SECRET: 'ejemplo' });
    expect(await new EnvSecrets().get('JWT_SECRET')).to.equal('ejemplo');
    expect(await fails(new EnvSecrets().get('DEMO_PASSWORD'))).to.equal(true);
  });
});
