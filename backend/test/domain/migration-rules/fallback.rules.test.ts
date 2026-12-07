import { expect } from 'chai';
import { DisplayRule } from '../../../src/domain/migration-rules/display.rule';
import { FallbackRule } from '../../../src/domain/migration-rules/fallback.rule';
import { RuleRegistry } from '../../../src/domain/migration-rules/rule-registry';
import { readStatements } from '../../../src/domain/cobol-reader/statement-reader';
import { apply, codes } from '../support';

describe('DISPLAY y comodín', () => {
  it('traduce DISPLAY con varios valores', () => {
    const node = apply(new DisplayRule(), 'DISPLAY "TOTAL: " TOTAL');
    expect(node.kind === 'DisplayStatement' && node.parts).to.have.length(2);
  });
  for (const cobol of ['DISPLAY', 'DISPLAY A UPON CONSOLE', 'DISPLAY A WITH NO ADVANCING']) {
    it(`no soporta ${cobol}`, () => expect(apply(new DisplayRule(), cobol).kind).to.equal('UnsupportedStatement'));
  }

  const cases: [string, string][] = [
    ['GO TO FIN.', 'W_GO_TO'],
    ['CALCULAR-TOTAL.', 'W_PARAGRAPH'],
    ['PROCEDURE DIVISION.', 'W_STRUCTURE'],
    ['PROGRAM-ID. DEMO.', 'W_STRUCTURE'],
    ['@@@ ???', 'W_UNSUPPORTED'],
  ];
  for (const [cobol, code] of cases) {
    it(`el comodín marca ${cobol}`, () => expect(codes(apply(new FallbackRule(), cobol))).to.deep.equal([code]));
  }

  it('el registro usa el comodín cuando ninguna regla reconoce la sentencia', () => {
    const registry = new RuleRegistry([new DisplayRule()], new FallbackRule());
    const [display, other] = readStatements('DISPLAY A.\nGO TO B.').statements;
    expect(registry.find(display!)).to.be.instanceOf(DisplayRule);
    expect(registry.find(other!)).to.be.instanceOf(FallbackRule);
  });
});
