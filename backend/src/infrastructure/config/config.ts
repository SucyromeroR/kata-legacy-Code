export interface Config {
  readonly port: number;
  readonly corsOrigin: string;
  readonly trustedProxies: number;
  readonly demoUser: string;
  /** Si existe, los secretos se leen de AWS Secrets Manager. */
  readonly awsSecretId: string | undefined;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:4300',
    trustedProxies: Number(env.TRUSTED_PROXIES ?? 0),
    demoUser: env.DEMO_USER ?? 'demo',
    awsSecretId: env.AWS_SECRET_ID,
  };
}
