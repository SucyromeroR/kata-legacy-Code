import { parseArithmetic } from '../cobol-reader/expression-parser';
import { TokenCursor } from '../cobol-reader/token-cursor';
import type { AstNode, Expression, Operator } from '../models/ast';
import type { Warning } from '../models/report';
import type { SymbolTable } from '../models/symbol-table';
import { isKeyword, type Statement, type Token } from '../models/token';
import { migrated, unsupported, warning, type Rule, type RuleContext } from './rule';

interface Operation {
  readonly target: string;
  readonly expression: Expression;
  readonly rounded: boolean;
}

export class ArithmeticRule implements Rule {
  readonly id = 'R4';
  readonly name = 'Operaciones';

  matches({ tokens }: Statement): boolean {
    return isKeyword(tokens[0], 'ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'COMPUTE');
  }

  toNode(statement: Statement, { symbols }: RuleContext): AstNode {
    const operation = parse(statement.tokens);
    if (!operation) return unsupported(statement, 'Operación no soportada: requiere migración manual.');

    const { target, expression, rounded } = operation;
    const type = symbols.typeOf(target);
    const divides = expression.some((t) => t.kind === 'op' && t.value === 'DIV');
    const warnings: Warning[] = [];
    const warn = (code: string, severity: Warning['severity'], message: string) =>
      warnings.push(warning(statement.line, code, severity, message));

    if (symbols.needsExactDecimals(target) || expression.some((t) => t.kind === 'var' && symbols.needsExactDecimals(t.value))) {
      warn('W_DECIMAL_PRECISION', 'high', 'Cálculo con decimales exactos en COBOL: use decimal.js para no perder precisión.');
    }
    if (rounded) warn('W_ROUNDED', 'high', 'ROUNDED no tiene equivalente directo: redondee el resultado manualmente.');
    else if (divides && type === undefined) {
      warn('W_UNKNOWN_TYPE', 'medium', `No se conoce el tipo de ${target}: si es entero, COBOL descarta los decimales.`);
    }

    const truncate = !rounded && type === 'integer' && (divides || usesDecimals(expression, symbols));
    return { ...migrated(this, statement, warnings), kind: 'ArithmeticStatement', target, expression, truncate };
  }
}

function usesDecimals(expression: Expression, symbols: SymbolTable): boolean {
  return expression.some(
    (t) => (t.kind === 'number' && t.value.includes('.')) || (t.kind === 'var' && symbols.typeOf(t.value) === 'decimal'),
  );
}

function parse(tokens: readonly Token[]): Operation | null {
  const verb = tokens[0]!.value;
  const cursor = new TokenCursor(tokens.slice(1));
  if (verb === 'COMPUTE') return parseCompute(cursor, tokens);

  const operands: Expression[] = [];
  for (let next = signedOperand(cursor); next; next = signedOperand(cursor)) operands.push(next);
  if (operands.length === 0) return null;
  const first = operands[0]!;

  switch (verb) {
    case 'ADD': {
      if (cursor.eatKeyword('GIVING')) return operands.length > 1 ? finish(cursor, join('ADD', operands)) : null;
      if (!cursor.eatKeyword('TO')) return null;
      const last = signedOperand(cursor);
      return last && finishWith(cursor, last, join('ADD', [last, ...operands]), join('ADD', [...operands, last]));
    }
    case 'SUBTRACT': {
      if (!cursor.eatKeyword('FROM')) return null;
      const last = signedOperand(cursor);
      return last && finishWith(cursor, last, join('SUB', [last, ...operands]));
    }
    case 'MULTIPLY': {
      if (operands.length > 1 || !cursor.eatKeyword('BY')) return null;
      const last = signedOperand(cursor);
      return last && finishWith(cursor, last, join('MUL', [last, first]), join('MUL', [first, last]));
    }
    default: {
      if (operands.length > 1) return null;
      const into = cursor.eatKeyword('INTO');
      if (!into && !cursor.eatKeyword('BY')) return null;
      const last = signedOperand(cursor);
      if (!last) return null;
      if (into) return finishWith(cursor, last, join('DIV', [last, first]));
      return cursor.eatKeyword('GIVING') ? finish(cursor, join('DIV', [first, last])) : null;
    }
  }
}

function parseCompute(cursor: TokenCursor, tokens: readonly Token[]): Operation | null {
  const target = cursor.identifier();
  const rounded = cursor.eatKeyword('ROUNDED');
  if (!target || !(cursor.eatSymbol('=') || cursor.eatKeyword('EQUAL'))) return null;
  const expression = parseArithmetic(tokens.slice(rounded ? 4 : 3));
  return expression && { target, expression, rounded };
}

/** Con GIVING el resultado va a otra variable; sin él, al último operando. */
function finishWith(cursor: TokenCursor, last: Expression, inPlace: Expression, giving = inPlace): Operation | null {
  if (cursor.eatKeyword('GIVING')) return finish(cursor, giving);
  const [only] = last;
  if (last.length !== 1 || only?.kind !== 'var') return null;
  const rounded = cursor.eatKeyword('ROUNDED');
  return cursor.done ? { target: only.value, expression: inPlace, rounded } : null;
}

function finish(cursor: TokenCursor, expression: Expression): Operation | null {
  const target = cursor.identifier();
  const rounded = cursor.eatKeyword('ROUNDED');
  return target && cursor.done ? { target, expression, rounded } : null;
}

function signedOperand(cursor: TokenCursor): Expression | null {
  const negative = cursor.eatSymbol('-');
  const operand = cursor.operand();
  if (!operand || operand.kind === 'string') return null;
  return negative ? [{ kind: 'op', value: 'NEG' }, operand] : [operand];
}

function join(operator: Operator, operands: Expression[]): Expression {
  return operands.flatMap((operand, i): Expression => (i === 0 ? operand : [{ kind: 'op', value: operator }, ...operand]));
}
