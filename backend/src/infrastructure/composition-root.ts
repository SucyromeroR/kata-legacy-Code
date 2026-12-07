import type { LoggerPort } from '../application/ports/logger.port';
import { MigrateCodeUseCase } from '../application/use-cases/migrate-code.use-case';
import { GeneratorRegistry } from '../domain/code-generators/code-generator';
import { NodeGenerator } from '../domain/code-generators/node.generator';
import { createDefaultRules } from '../domain/migration-rules/rule-registry';
import { ApiController } from './adapters/api/api-controller';
import { JweEncryption } from './adapters/encryption/jwe.encryption';
import { ConsoleLogger } from './adapters/logging/console.logger';
import { TokenService } from './adapters/request-security/token-service';
import { AwsSecrets } from './adapters/secrets/aws.secrets';
import { EnvSecrets } from './adapters/secrets/env.secrets';
import type { Config } from './config/config';

/** Único lugar donde se crean y conectan las piezas. */
export function createMigrateCode(logger: LoggerPort): MigrateCodeUseCase {
  return new MigrateCodeUseCase(createDefaultRules(), new GeneratorRegistry([new NodeGenerator()]), logger, { now: () => Date.now() });
}

export function createController(config: Config): ApiController {
  const logger = new ConsoleLogger();
  const secrets = config.awsSecretId ? new AwsSecrets(config.awsSecretId) : new EnvSecrets();
  return new ApiController(
    createMigrateCode(logger),
    new TokenService(config.demoUser, secrets),
    new JweEncryption(secrets),
    logger,
  );
}
