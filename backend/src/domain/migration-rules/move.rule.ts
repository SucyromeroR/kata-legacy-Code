import { TokenCursor } from '../cobol-reader/token-cursor';
import type { AstNode, Expression, Operand } from '../models/ast';
import type { SymbolTable } from '../models/symbol-table';
import { isKeyword, type Statement } from '../models/token';
import { migrated, unsupported, warning, type Rule, type RuleContext } from './rule';

export class MoveRule implements Rule {
  readonly id = 'R3';
  readonly name = 'Asignación';

  matches({ tokens }: Statement): boolean {
    return isKeyword(tokens[0], 'MOVE');
  }

  toNode(statement: Statement, { symbols }: RuleContext): AstNode {
    const cursor = new TokenCursor(statement.tokens.slice(1));
    const negative = cursor.eatSymbol('-');
    const value = cursor.operand();
    if (!value || (negative && value.kind !== 'number') || !cursor.eatKeyword('TO')) return unsupported(statement);

    const target = cursor.identifier();
    if (!target) return unsupported(statement);
    if (cursor.identifier()) {
      return unsupported(statement, 'MOVE con varios destinos: sepárelo en varias asignaciones.', 'W_MULTIPLE_TARGETS', 'medium');
    }
    if (!cursor.done) return unsupported(statement);

    const warnings =
      symbols.typeOf(target) === 'integer' && isDecimal(value, symbols)
        ? [warning(statement.line, 'W_TRUNCATION', 'medium', `COBOL descarta los decimales al mover a ${target}; Node los conserva.`)]
        : [];
    const expression: Expression = negative ? [{ kind: 'op', value: 'NEG' }, value] : [value];
    return { ...migrated(this, statement, warnings), kind: 'AssignStatement', target, value: expression };
  }
}

function isDecimal(operand: Operand, symbols: SymbolTable): boolean {
  return operand.kind === 'var' ? symbols.typeOf(operand.value) === 'decimal' : operand.kind === 'number' && operand.value.includes('.');
}
