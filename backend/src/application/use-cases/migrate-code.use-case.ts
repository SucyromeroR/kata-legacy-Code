import { parseProgram } from '../../domain/program-parser/parser';
import { readStatements } from '../../domain/cobol-reader/statement-reader';
import type { GeneratorRegistry } from '../../domain/code-generators/code-generator';
import { InvalidMigrationError, MigrationTimeoutError } from '../../domain/errors/migration-errors';
import { buildReport } from '../../domain/migration-report/report-builder';
import type { RuleRegistry } from '../../domain/migration-rules/rule-registry';
import type { ClockPort } from '../ports/clock.port';
import type { LoggerPort } from '../ports/logger.port';
import type { MigrateCodeCommand, MigrateCodePort, MigrateCodeResult } from '../ports/migrate-code.port';

export const DEFAULT_LIMITS = { maxBytes: 100 * 1024, maxLines: 5000, maxMilliseconds: 2000 };

export class MigrateCodeUseCase implements MigrateCodePort {
  constructor(
    private readonly rules: RuleRegistry,
    private readonly generators: GeneratorRegistry,
    private readonly logger: LoggerPort,
    private readonly clock: ClockPort,
    private readonly limits = DEFAULT_LIMITS,
  ) {}

  execute({ requestId, source, target }: MigrateCodeCommand): MigrateCodeResult {
    const generator = this.generators.find(target);
    if (!generator) throw new InvalidMigrationError('El lenguaje destino no está permitido.');
    const bytes = this.validateSource(source);

    const started = this.clock.now();
    // Node no puede interrumpir código síncrono, así que el plazo se revisa línea a línea.
    const checkpoint = () => {
      if (this.clock.now() - started > this.limits.maxMilliseconds) throw new MigrationTimeoutError();
    };

    const { statements, codeLines } = readStatements(source, checkpoint);
    const program = parseProgram(statements, this.rules, checkpoint);
    const code = generator.generate(program);
    const report = buildReport(program, codeLines, this.rules.rules);

    this.logger.log('info', 'migration_completed', {
      requestId,
      bytes,
      lines: report.stats.totalLines,
      rules: report.rulesApplied.map((rule) => rule.ruleId),
      warnings: report.warnings.length,
    });
    return { code, report };
  }

  private validateSource(source: string): number {
    const { maxBytes, maxLines } = this.limits;
    if (source.trim() === '') throw new InvalidMigrationError('El código fuente está vacío.');
    const bytes = new TextEncoder().encode(source).length;
    if (bytes > maxBytes) throw new InvalidMigrationError(`El código supera el máximo de ${maxBytes / 1024} KB.`);
    if (source.split(/\r\n|\n|\r/).length > maxLines) {
      throw new InvalidMigrationError(`El código supera el máximo de ${maxLines} líneas.`);
    }
    return bytes;
  }
}
