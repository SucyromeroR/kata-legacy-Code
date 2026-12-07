import type { LoggerPort } from '../application/ports/logger.port';
import { MigrateCodeUseCase } from '../application/use-cases/migrate-code.use-case';
import { GeneratorRegistry } from '../domain/code-generators/code-generator';
import { NodeGenerator } from '../domain/code-generators/node.generator';
import { createDefaultRules } from '../domain/migration-rules/rule-registry';
import { ApiController } from './adapters/api/api-controller';
import { ConsoleLogger } from './adapters/logging/console.logger';

/** Único lugar donde se crean y conectan las piezas. */
export function createMigrateCode(logger: LoggerPort): MigrateCodeUseCase {
  return new MigrateCodeUseCase(createDefaultRules(), new GeneratorRegistry([new NodeGenerator()]), logger, { now: () => Date.now() });
}

export function createController(): ApiController {
  const logger = new ConsoleLogger();
  return new ApiController(createMigrateCode(logger), logger);
}
