import { TokenCursor } from '../cobol-reader/token-cursor';
import type { AstNode, Operand } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { migrated, unsupported, type Rule } from './rule';

export class DisplayRule implements Rule {
  readonly id = 'S1';
  readonly name = 'Salida por pantalla';

  matches({ tokens }: Statement): boolean {
    return isKeyword(tokens[0], 'DISPLAY');
  }

  toNode(statement: Statement): AstNode {
    const cursor = new TokenCursor(statement.tokens.slice(1));
    const parts: Operand[] = [];
    for (let part = cursor.operand(); part; part = cursor.operand()) parts.push(part);
    if (parts.length === 0 || !cursor.done) return unsupported(statement);
    return { ...migrated(this, statement), kind: 'DisplayStatement', parts };
  }
}
