import { expect } from 'chai';
import { parseProgram } from '../../../src/domain/program-parser/parser';
import { readStatements } from '../../../src/domain/cobol-reader/statement-reader';
import { createDefaultRules } from '../../../src/domain/migration-rules/rule-registry';
import type { AstNode } from '../../../src/domain/models/ast';

const parse = (...lines: string[]) => parseProgram(readStatements(lines.join('\n')).statements, createDefaultRules()).body;

/** Resumen legible del árbol. "x2" indica cuántas líneas quedaron como comentario. */
function outline(nodes: AstNode[]): string {
  return nodes
    .map((n) => {
      if (n.kind === 'IfStatement') return `if{${outline(n.thenBody)}}{${outline(n.elseBody)}}`;
      if (n.kind === 'LoopStatement') return `loop{${outline(n.body)}}`;
      if (n.kind === 'UnsupportedStatement') return `todo:${n.warnings[0]!.code}x${n.lines.length}`;
      return n.kind.replace(/(Statement|Declaration)$/, '').toLowerCase();
    })
    .join(',');
}
const D = 'DISPLAY A';

describe('parser con pila', () => {
  const cases: [string, string[], string][] = [
    ['IF con ELSE', ['IF A > 0', D, 'ELSE', 'MOVE 1 TO A', 'END-IF'], 'if{display}{assign}'],
    ['IF dentro de IF', ['IF A > 0', 'IF B > 0', D, 'ELSE', D, 'END-IF', 'END-IF'], 'if{if{display}{display}}{}'],
    ['IF dentro de PERFORM', ['PERFORM UNTIL A > 5', 'IF B > 0', D, 'END-IF', 'ADD 1 TO A', 'END-PERFORM', D], 'loop{if{display}{},arithmetic},display'],
    ['ELSE IF en una línea', ['IF A > 0', D, 'ELSE IF B > 0', D, 'END-IF', 'END-IF'], 'if{display}{if{display}{}}'],
    ['END-IF con punto', ['IF A > 0', D, 'END-IF.', D], 'if{display}{},display'],

    ['IF sin cerrar', [D, 'IF A > 0', D], 'display,todo:W_UNCLOSED_BLOCKx2'],
    ['IF interior sin cerrar', ['PERFORM UNTIL A > 5', 'IF B > 0', D, 'END-PERFORM', D], 'loop{todo:W_UNCLOSED_BLOCKx2},display'],
    ['IF cerrado con punto', ['IF A > 0', 'DISPLAY A.', D], 'todo:W_UNCLOSED_BLOCKx2,display'],
    ['END-IF huérfano', [D, 'END-IF', D], 'display,todo:W_ORPHAN_ENDx1,display'],
    ['ELSE huérfano', [D, 'ELSE', D], 'display,todo:W_ORPHAN_ENDx1,display'],
    ['dos ELSE', ['IF A > 0', D, 'ELSE', D, 'ELSE', D, 'END-IF', D], 'todo:W_UNSUPPORTED_BLOCKx7,display'],
    ['ELSE oculto en una línea no soportada', ['IF A > 0', 'DISPLAY A ELSE', D, 'END-IF', D], 'todo:W_UNSUPPORTED_BLOCKx4,display'],

    ['EVALUATE completo', ['EVALUATE A', 'WHEN 1', D, 'END-EVALUATE', D], 'todo:W_UNSUPPORTED_BLOCKx4,display'],
    ['PERFORM VARYING completo', ['PERFORM VARYING I FROM 1 BY 1 UNTIL I > 3', D, 'END-PERFORM', D], 'todo:W_UNSUPPORTED_BLOCKx3,display'],
    ['PERFORM N TIMES completo', ['PERFORM 3 TIMES', D, 'END-PERFORM', D], 'todo:W_UNSUPPORTED_BLOCKx3,display'],
    ['IF ilegible con bloques dentro', ['IF ES-VALIDO', 'IF A > 0', D, 'END-IF', 'ELSE', D, 'END-IF', D], 'todo:W_UNSUPPORTED_BLOCKx7,display'],
    ['IF ilegible dentro de un IF', ['IF A > 0', 'IF ES-VALIDO', D, 'END-IF', D, 'END-IF'], 'if{todo:W_UNSUPPORTED_BLOCKx3,display}{}'],
    ['IF de una sola línea', ['IF A > 0 DISPLAY A END-IF', D], 'todo:W_UNSUPPORTEDx1,display'],
    ['ON SIZE ERROR', ['ADD 1 TO A', 'ON SIZE ERROR', D, 'END-ADD', D], 'arithmetic,todo:W_UNSUPPORTED_BLOCKx3,display'],
    ['ON SIZE ERROR cerrado por el IF', ['IF A > 0', 'ADD 1 TO A', 'ON SIZE ERROR', D, 'END-IF', D], 'if{arithmetic,todo:W_UNSUPPORTED_BLOCKx2}{},display'],
    ['READ con AT END', ['READ ARCHIVO', 'AT END', D, 'END-READ', D], 'todo:W_UNSUPPORTEDx1,todo:W_UNSUPPORTED_BLOCKx3,display'],
    ['EXEC SQL', ['EXEC SQL', 'SELECT X', 'END-EXEC', D], 'todo:W_UNSUPPORTED_BLOCKx3,display'],

    ['PERFORM de párrafo no abre bloque', ['PERFORM A THRU B', D], 'todo:W_UNSUPPORTEDx1,display'],
    ['declaración dentro de un bloque', ['IF A > 0', '01 B PIC 9', 'END-IF'], 'if{todo:W_UNSUPPORTEDx1}{}'],
  ];
  for (const [name, lines, expected] of cases) {
    it(name, () => expect(outline(parse(...lines))).to.equal(expected));
  }

  it('no se desborda con miles de bloques anidados', () => {
    expect(() => parse(...Array<string>(5000).fill('IF A > 0'))).not.to.throw();
    const n = 2000;
    const body = parse(...Array<string>(n).fill('IF A > 0'), ...Array<string>(n).fill('END-IF'), D);
    expect(body.at(-1)!.kind).to.equal('DisplayStatement');
  });
  it('revisa el tiempo límite en cada sentencia', () => {
    let calls = 0;
    parseProgram(readStatements(`${D}\n${D}`).statements, createDefaultRules(), () => calls++);
    expect(calls).to.equal(2);
  });
});
