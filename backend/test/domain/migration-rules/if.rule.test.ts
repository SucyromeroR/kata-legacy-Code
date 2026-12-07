import { expect } from 'chai';
import { IfRule } from '../../../src/domain/migration-rules/if.rule';
import type { Expression } from '../../../src/domain/models/ast';
import { apply } from '../support';

const condition = (text: string): string => {
  const node = apply(new IfRule(), `IF ${text}`);
  return node.kind === 'IfStatement' ? show(node.condition) : node.kind;
};
const show = (e: Expression) => e.map((t) => t.value).join(' ');

describe('R1 condicionales', () => {
  const cases: [string, string][] = [
    ['A > 0', 'A GT 0'],
    ['A < 0', 'A LT 0'],
    ['A = 0', 'A EQ 0'],
    ['A >= 0', 'A GTE 0'],
    ['A <= 0', 'A LTE 0'],
    ['A <> 0', 'A NEQ 0'],
    ['A IS GREATER THAN 0', 'A GT 0'],
    ['A LESS THAN 0', 'A LT 0'],
    ['A EQUAL TO 0', 'A EQ 0'],
    ['A GREATER THAN OR EQUAL TO 0', 'A GTE 0'],
    ['A NOT = 0', 'A NEQ 0'],
    ['A NOT > 0', 'A LTE 0'],
    ['NOT A = 0', 'NOT ( A EQ 0 )'],
    ['A > 0 AND B < 5 OR C = "X"', 'A GT 0 AND B LT 5 OR C EQ X'],
    ['(A > 0 OR B > 0) AND C > 0', '( A GT 0 OR B GT 0 ) AND C GT 0'],
    ['(A + 1) * 2 > B', '( A ADD 1 ) MUL 2 GT B'],
    ['A > 0 THEN', 'A GT 0'],
    ['A = ZERO', 'A EQ 0'],
  ];
  for (const [cobol, expected] of cases) {
    it(`traduce IF ${cobol}`, () => expect(condition(cobol)).to.equal(expected));
  }

  for (const cobol of ['A > 1 OR 2', 'ES-VALIDO', 'A > ', 'TABLA(1) > 0', 'A > 0 DISPLAY "X"', '(A > 0', 'A IS NUMERIC']) {
    it(`no inventa una condición para IF ${cobol}`, () => expect(condition(cobol)).to.equal('UnsupportedStatement'));
  }

  it('rechaza paréntesis demasiado anidados sin desbordar la pila', () => {
    expect(condition('('.repeat(20_000) + 'A > 0')).to.equal('UnsupportedStatement');
  });
});
