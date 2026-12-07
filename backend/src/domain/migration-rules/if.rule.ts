import { parseCondition } from '../cobol-reader/expression-parser';
import type { AstNode } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { migrated, unsupported, type BlockRule } from './rule';

export class IfRule implements BlockRule {
  readonly id = 'R1';
  readonly name = 'Condicionales';
  readonly endKeyword = 'END-IF';

  matches({ tokens }: Statement): boolean {
    return isKeyword(tokens[0], 'IF');
  }

  toNode(statement: Statement): AstNode {
    const { tokens } = statement;
    const condition = parseCondition(tokens.slice(1, isKeyword(tokens.at(-1), 'THEN') ? -1 : undefined));
    if (!condition) return unsupported(statement, 'Condición IF no soportada: requiere migración manual.');
    return { ...migrated(this, statement), kind: 'IfStatement', condition, thenBody: [], elseBody: [] };
  }

  bodyOf(node: AstNode): AstNode[] {
    return node.kind === 'IfStatement' ? node.thenBody : [];
  }

  elseBodyOf(node: AstNode): AstNode[] {
    return node.kind === 'IfStatement' ? node.elseBody : [];
  }
}
