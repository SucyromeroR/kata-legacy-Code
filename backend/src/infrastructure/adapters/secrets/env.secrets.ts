import type { SecretName, SecretsPort } from '../../../application/ports/secrets.port';

/** Local y on-premise: variables de entorno. */
export class EnvSecrets implements SecretsPort {
  async get(name: SecretName): Promise<string> {
    const value = process.env[name];
    if (!value) throw new Error(`Falta la variable de entorno ${name}.`);
    return value;
  }
}
