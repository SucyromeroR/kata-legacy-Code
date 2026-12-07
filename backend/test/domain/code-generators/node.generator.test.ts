import { expect } from 'chai';
import ts from 'typescript';
import { parseProgram } from '../../../src/domain/program-parser/parser';
import { readStatements } from '../../../src/domain/cobol-reader/statement-reader';
import { NodeGenerator } from '../../../src/domain/code-generators/node.generator';
import { createDefaultRules } from '../../../src/domain/migration-rules/rule-registry';

const migrate = (source: string) =>
  new NodeGenerator().generate(parseProgram(readStatements(source).statements, createDefaultRules()));

/** Analiza la sintaxis sin ejecutar el código. */
const syntaxErrors = (code: string) =>
  ts.transpileModule(code, { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext } })
    .diagnostics!.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));

describe('generador Node', () => {
  it('migra el ejemplo del enunciado', () => {
    const code = migrate('IF AMOUNT > 0\nDISPLAY "VALID"\nELSE\nDISPLAY "INVALID"\nEND-IF');
    expect(code).to.equal('if (amount > 0) {\n  logger.info("VALID");\n} else {\n  logger.info("INVALID");\n}\n');
    expect(code.replace(/\s+/g, ' ').trim()).to.equal('if (amount > 0) { logger.info("VALID"); } else { logger.info("INVALID"); }');
  });

  const cases: [string, string][] = [
    ['PERFORM UNTIL I > 3\nADD 1 TO I\nEND-PERFORM', 'while (!(i > 3)) {\n  i = i + 1;\n}'],
    ['IF NOT A = 1 AND (B <> "X" OR C >= -2)\nEND-IF', 'if (!(a === 1) && (b !== "X" || c >= -2)) {\n}'],
    ['01 TOTAL-VENTA PIC 9(3) VALUE 007.', 'let totalVenta = 7;'],
    ['01 A PIC S9V99 VALUE -00.50.', 'let a = -0.50;'],
    ['01 NOMBRE PIC X(5).', 'let nombre = "";'],
    ['MOVE -5 TO A', 'a = -5;'],
    ['01 N PIC 9(4).\nDIVIDE 2 INTO N', 'let n = 0;\nn = Math.trunc(n / 2);'],
    ['COMPUTE A = (B + 1) * -C', 'a = (b + 1) * -c;'],
    ['PERFORM CALCULAR-TOTAL', 'calcularTotal();'],
    ["CALL 'PROG-X' USING A B", "// TODO: migración manual — CALL 'PROG-X' USING A B\nprogX(a, b);"],
    ['DISPLAY A', 'logger.info(a);'],
    ['DISPLAY "T: " A', 'logger.info(`T: ${a}`);'],
    ['GO TO FIN.', '// TODO: migración manual — GO TO FIN.'],
    ['MOVE 1 TO CLASS', 'class_ = 1;'],
    ['MOVE 1 TO LOGGER', 'logger_ = 1;'],
    ['MOVE 1 TO A-1\nMOVE 2 TO A1', 'a1 = 1;\na1_ = 2;'],
    ['MOVE 1 TO 1A', '_1a = 1;'],
  ];
  for (const [cobol, expected] of cases) {
    it(`genera ${cobol.split('\n')[0]}`, () => expect(migrate(cobol)).to.equal(`${expected}\n`));
  }

  it('escapa textos y comentarios para que no inyecten código', () => {
    expect(migrate(`DISPLAY '"); x(); //\\'`)).to.equal('logger.info("\\"); x(); //\\\\");\n');
    expect(migrate("DISPLAY '`${x()}' A")).to.equal('logger.info(`\\`\\${x()}${a}`);\n');
    expect(migrate('GO TO\u2028evil()')).to.equal('// TODO: migración manual — GO TO evil()\n');
    expect(migrate('DISPLAY "a\u202eb"')).to.equal('logger.info("a\\u202eb");\n');
  });

  it('siempre produce código con sintaxis válida, sea cual sea la entrada', () => {
    const pieces = [
      'IF A > 0', 'IF NOT (A = 1 OR B < "X")', 'IF RARO', 'ELSE', 'ELSE IF B = 2', 'END-IF', 'END-IF.', 'PERFORM UNTIL A > 5',
      'PERFORM VARYING I FROM 1 BY 1 UNTIL I > 3', 'END-PERFORM', 'PERFORM P-1', 'MOVE -1 TO A', 'MOVE "`${" TO NEW', 'ADD 1 TO A',
      'COMPUTE A = - B / (C - -2)', 'DIVIDE 0 INTO A', "CALL 'P' USING A, B", 'DISPLAY "*/" A \'`${\'', 'EVALUATE A', 'WHEN 1',
      'END-EVALUATE', 'ON SIZE ERROR', 'END-ADD', '01 A PIC 9(5)V99 VALUE 010.', '01 A PIC X.', '05 B REDEFINES A PIC X.', 'GO TO X.',
      'AND B > 1', '@#$ \u2028 "', 'STOP RUN.', 'MAIN-P.', '+ 1',
    ];
    let seed = 42;
    const random = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >>> 8) % n;
    for (let run = 0; run < 400; run++) {
      const source = Array.from({ length: 1 + random(25) }, () => pieces[random(pieces.length)]).join('\n');
      const code = migrate(source);
      expect(syntaxErrors(code), `${source}\n-----\n${code}`).to.deep.equal([]);
    }
  }).timeout(30_000);
});
