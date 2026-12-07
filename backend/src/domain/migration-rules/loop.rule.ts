import { parseCondition } from '../cobol-reader/expression-parser';
import type { AstNode } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { migrated, unsupported, type BlockRule } from './rule';

export class LoopRule implements BlockRule {
  readonly id = 'R2';
  readonly name = 'Loops';
  readonly endKeyword = 'END-PERFORM';

  matches({ tokens }: Statement): boolean {
    return isKeyword(tokens[0], 'PERFORM') && isKeyword(tokens[1], 'UNTIL');
  }

  toNode(statement: Statement): AstNode {
    const condition = parseCondition(statement.tokens.slice(2));
    if (!condition) return unsupported(statement, 'Condición UNTIL no soportada: requiere migración manual.');
    return { ...migrated(this, statement), kind: 'LoopStatement', condition, body: [] };
  }

  bodyOf(node: AstNode): AstNode[] {
    return node.kind === 'LoopStatement' ? node.body : [];
  }
}
