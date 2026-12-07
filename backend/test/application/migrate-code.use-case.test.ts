import { expect } from 'chai';
import sinon from 'sinon';
import { DEFAULT_LIMITS, MigrateCodeUseCase } from '../../src/application/use-cases/migrate-code.use-case';
import { GeneratorRegistry, type CodeGenerator } from '../../src/domain/code-generators/code-generator';
import { NodeGenerator } from '../../src/domain/code-generators/node.generator';
import { InvalidMigrationError, MigrationTimeoutError } from '../../src/domain/errors/migration-errors';
import { createDefaultRules } from '../../src/domain/migration-rules/rule-registry';

function setup(extra: CodeGenerator[] = []) {
  const logger = { log: sinon.stub() };
  const clock = { now: sinon.stub().returns(0) };
  const generators = new GeneratorRegistry([new NodeGenerator(), ...extra]);
  const useCase = new MigrateCodeUseCase(createDefaultRules(), generators, logger, clock);
  const run = (source: string, target = 'node') => useCase.execute({ requestId: 'req-1', source, target });
  return { run, logger, clock };
}

describe('caso de uso: migrar código', () => {
  it('escenario feliz: migra todo sin warnings', () => {
    const { code, report } = setup().run('IF AMOUNT > 0\nDISPLAY "VALID"\nELSE\nDISPLAY "INVALID"\nEND-IF');
    expect(code).to.contain('if (amount > 0) {');
    expect(report.warnings).to.deep.equal([]);
    expect(report.stats.coveragePercent).to.equal(100);
  });
  it('escenario con riesgo: migra y avisa de la precisión decimal', () => {
    const { code, report } = setup().run('01 SALDO PIC 9(7)V99.\nCOMPUTE SALDO = SALDO * 1.05');
    expect(code).to.equal('let saldo = 0;\nsaldo = saldo * 1.05;\n');
    expect(report.warnings).to.have.length(1);
    expect(report.warnings[0]).to.include({ code: 'W_DECIMAL_PRECISION', severity: 'high', line: 2 });
  });
  it('escenario no soportado: marca lo que no entiende y migra lo demás', () => {
    const { code, report } = setup().run("MOVE 1 TO A.\n05 B REDEFINES A PIC X.\nCALL 'PROG' USING A.\nGO TO FIN.\nDISPLAY A.");
    expect(code.match(/\/\/ TODO/g)).to.have.length(3);
    expect(code).to.contain('a = 1;').and.to.contain('logger.info(a);');
    expect(report.warnings.map((w) => w.code)).to.include.members(['W_REDEFINES', 'W_EXTERNAL_CALL', 'W_GO_TO']);
  });

  it('usa cualquier generador registrado sin cambiar el motor', () => {
    expect(setup([{ target: 'otro', generate: () => 'OTRO' }]).run('MOVE 1 TO A', 'otro').code).to.equal('OTRO');
  });

  const invalid: [string, string, string][] = [
    ['entrada vacía', '  \n ', 'node'],
    ['destino no permitido', 'MOVE 1 TO A', 'cobol'],
    ['destino con nombre heredado', 'MOVE 1 TO A', 'constructor'],
    ['demasiado tamaño', 'A'.repeat(DEFAULT_LIMITS.maxBytes + 1), 'node'],
    ['demasiado tamaño en bytes', 'ñ'.repeat(DEFAULT_LIMITS.maxBytes / 2 + 1), 'node'],
    ['demasiadas líneas', '\n'.repeat(DEFAULT_LIMITS.maxLines) + 'A', 'node'],
  ];
  for (const [name, source, target] of invalid) {
    it(`rechaza ${name}`, () => expect(() => setup().run(source, target)).to.throw(InvalidMigrationError));
  }

  it('se detiene al superar el tiempo límite', () => {
    const { run, clock } = setup();
    clock.now.onFirstCall().returns(0);
    clock.now.returns(DEFAULT_LIMITS.maxMilliseconds + 1);
    expect(() => run('MOVE 1 TO A')).to.throw(MigrationTimeoutError);
  });
  it('responde rápido con la entrada más grande permitida', () => {
    for (const piece of ['(', '"', 'A ', 'IF ', '9(', '- ', 'NOT ', '\nIF A > 0', '\n+ 1', '\nON SIZE ERROR']) {
      const lines = piece.startsWith('\n') ? DEFAULT_LIMITS.maxLines - 1 : Infinity;
      const count = Math.min(lines, Math.floor((DEFAULT_LIMITS.maxBytes - 20) / piece.length));
      const started = Date.now();
      setup().run('COMPUTE A = ' + piece.repeat(count));
      setup().run('IF ' + piece.repeat(count));
      expect(Date.now() - started, piece).to.be.lessThan(2000);
    }
  }).timeout(30_000);
  it('registra datos de la petición, nunca el código fuente', () => {
    const { run, logger } = setup();
    run('DISPLAY "DATO-CONFIDENCIAL"');
    sinon.assert.calledOnceWithExactly(logger.log, 'info', 'migration_completed', sinon.match({ requestId: 'req-1', rules: ['S1'] }));
    expect(JSON.stringify(logger.log.args)).not.to.contain('CONFIDENCIAL');
  });
});
