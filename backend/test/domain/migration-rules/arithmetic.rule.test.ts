import { expect } from 'chai';
import { ArithmeticRule } from '../../../src/domain/migration-rules/arithmetic.rule';
import { SymbolTable } from '../../../src/domain/models/symbol-table';
import { apply, codes } from '../support';

const symbols = new SymbolTable();
symbols.declare('ENTERO', 'integer');
symbols.declare('SALDO', 'decimal');
symbols.declare('EMPACADO', 'integer', true);

const run = (text: string) => apply(new ArithmeticRule(), text, symbols);
const show = (text: string): string => {
  const node = run(text);
  return node.kind === 'ArithmeticStatement' ? `${node.target} = ${node.expression.map((t) => t.value).join(' ')}` : node.kind;
};

describe('R4 operaciones', () => {
  const cases: [string, string][] = [
    ['ADD 1 TO A', 'A = A ADD 1'],
    ['ADD A B TO C', 'C = C ADD A ADD B'],
    ['ADD A TO B GIVING C', 'C = A ADD B'],
    ['ADD A B GIVING C', 'C = A ADD B'],
    ['ADD -1 TO A', 'A = A ADD NEG 1'],
    ['SUBTRACT 1 FROM A', 'A = A SUB 1'],
    ['SUBTRACT A B FROM C', 'C = C SUB A SUB B'],
    ['SUBTRACT A FROM B GIVING C', 'C = B SUB A'],
    ['MULTIPLY 2 BY A', 'A = A MUL 2'],
    ['MULTIPLY A BY B GIVING C', 'C = A MUL B'],
    ['DIVIDE 2 INTO A', 'A = A DIV 2'],
    ['DIVIDE A INTO B GIVING C', 'C = B DIV A'],
    ['DIVIDE A BY B GIVING C', 'C = A DIV B'],
    ['COMPUTE A = (B + 1) * C', 'A = ( B ADD 1 ) MUL C'],
  ];
  for (const [cobol, expected] of cases) {
    it(`traduce ${cobol}`, () => expect(show(cobol)).to.equal(expected));
  }
  for (const cobol of [
    'ADD 1 TO A B', 'ADD TO A', 'MULTIPLY 2 BY 3', 'DIVIDE A BY B', 'DIVIDE A INTO B GIVING C REMAINDER D',
    'COMPUTE A = B ** 2', 'COMPUTE A = "X"', 'COMPUTE A = ', 'ADD 1 TO A ON SIZE ERROR DISPLAY "E"',
  ]) {
    it(`no soporta ${cobol}`, () => expect(show(cobol)).to.equal('UnsupportedStatement'));
  }

  it('avisa de la precisión con decimales y COMP-3', () => {
    expect(codes(run('COMPUTE SALDO = SALDO * 1.05'))).to.deep.equal(['W_DECIMAL_PRECISION']);
    expect(codes(run('ADD 1 TO EMPACADO'))).to.deep.equal(['W_DECIMAL_PRECISION']);
    expect(codes(run('ADD 1 TO ENTERO'))).to.deep.equal([]);
  });
  it('descarta decimales si el destino es entero', () => {
    expect(run('DIVIDE 2 INTO ENTERO')).to.include({ truncate: true });
    expect(run('COMPUTE ENTERO = ENTERO * 1.5')).to.include({ truncate: true });
    expect(run('ADD 1 TO ENTERO')).to.include({ truncate: false });
    expect(run('DIVIDE 2 INTO SALDO')).to.include({ truncate: false });
  });
  it('avisa de una división cuyo destino no se conoce', () => {
    expect(codes(run('DIVIDE 2 INTO OTRO'))).to.deep.equal(['W_UNKNOWN_TYPE']);
  });
  it('avisa de ROUNDED y no trunca', () => {
    const node = run('COMPUTE ENTERO ROUNDED = ENTERO / 2');
    expect(codes(node)).to.deep.equal(['W_ROUNDED']);
    expect(node).to.include({ truncate: false });
  });
});
