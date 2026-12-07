export type SecretName = 'JWT_SECRET' | 'JWE_PRIVATE_KEY' | 'DEMO_PASSWORD';

export interface SecretsPort {
  get(name: SecretName): Promise<string>;
}
