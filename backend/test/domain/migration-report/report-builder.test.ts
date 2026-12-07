import { expect } from 'chai';
import { parseProgram } from '../../../src/domain/program-parser/parser';
import { readStatements } from '../../../src/domain/cobol-reader/statement-reader';
import { buildReport } from '../../../src/domain/migration-report/report-builder';
import { createDefaultRules } from '../../../src/domain/migration-rules/rule-registry';

const report = (...lines: string[]) => {
  const rules = createDefaultRules();
  const { statements, codeLines } = readStatements(lines.join('\n'));
  return buildReport(parseProgram(statements, rules), codeLines, rules.rules);
};

describe('reporte', () => {
  it('cuenta las reglas aplicadas y sus líneas', () => {
    const { rulesApplied } = report('IF A > 0', 'IF B > 0', 'MOVE 1 TO A', 'END-IF', 'END-IF', '01 C PIC 9');
    expect(rulesApplied).to.deep.equal([
      { ruleId: 'R1', name: 'Condicionales', occurrences: 2, lines: [1, 2] },
      { ruleId: 'R3', name: 'Asignación', occurrences: 2, lines: [3, 6] },
    ]);
  });
  it('calcula la cobertura sin contar vacías ni comentarios', () => {
    expect(report('* nota', '', 'MOVE 1 TO A', 'GO TO X.', 'DISPLAY A').stats).to.deep.equal({
      totalLines: 3, migratedLines: 2, unsupportedLines: 1, coveragePercent: 67,
    });
  });
  it('no cuenta como migrado lo que está en un bloque descartado', () => {
    const result = report('EVALUATE A', 'MOVE 1 TO A', 'END-EVALUATE');
    expect(result.rulesApplied).to.deep.equal([]);
    expect(result.stats.unsupportedLines).to.equal(3);
  });
  it('ordena los warnings por línea', () => {
    expect(report('GO TO X.', 'IF A > 0', 'GO TO Y', 'END-IF').warnings.map((w) => w.line)).to.deep.equal([1, 3]);
  });
  it('acepta un programa que solo tiene comentarios', () => {
    expect(report('* nota').stats).to.deep.equal({ totalLines: 0, migratedLines: 0, unsupportedLines: 0, coveragePercent: 0 });
  });
  it('no redondea a 100 si algo quedó sin migrar', () => {
    expect(report(...Array<string>(999).fill('DISPLAY A'), 'GO TO X').stats.coveragePercent).to.equal(99);
  });
});
