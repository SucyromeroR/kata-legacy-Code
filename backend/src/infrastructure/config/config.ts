export interface Config {
  readonly port: number;
  readonly demoUser: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    demoUser: env.DEMO_USER ?? 'demo',
  };
}
