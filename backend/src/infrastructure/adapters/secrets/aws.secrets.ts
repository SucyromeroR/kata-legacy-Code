import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import type { SecretName, SecretsPort } from '../../../application/ports/secrets.port';

interface SecretsClient {
  send(command: GetSecretValueCommand): Promise<{ SecretString?: string | undefined }>;
}

/** AWS: un secreto JSON en Secrets Manager, leído una vez por instancia. */
export class AwsSecrets implements SecretsPort {
  private cache: Promise<Record<string, string>> | null = null;

  constructor(
    private readonly secretId: string,
    private readonly client: SecretsClient = new SecretsManagerClient(),
  ) {}

  async get(name: SecretName): Promise<string> {
    this.cache ??= this.load();
    const value = (await this.cache)[name];
    if (!value) throw new Error(`Falta ${name} en Secrets Manager.`);
    return value;
  }

  private async load(): Promise<Record<string, string>> {
    try {
      const { SecretString } = await this.client.send(new GetSecretValueCommand({ SecretId: this.secretId }));
      return JSON.parse(SecretString ?? '{}');
    } catch (error) {
      this.cache = null;
      throw error;
    }
  }
}
