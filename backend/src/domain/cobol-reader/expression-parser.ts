import type { Expression, Operator } from '../models/ast';
import { isKeyword, type Token } from '../models/token';
import { TokenCursor } from './token-cursor';

const MAX_DEPTH = 50;
const RELATIONS: Record<string, Operator> = { '>': 'GT', '<': 'LT', '=': 'EQ', '>=': 'GTE', '<=': 'LTE', '<>': 'NEQ' };
const NEGATED: Partial<Record<Operator, Operator>> = {
  GT: 'LTE', LT: 'GTE', EQ: 'NEQ', NEQ: 'EQ', GTE: 'LT', LTE: 'GT',
};
const ARITHMETIC: Record<string, Operator> = { '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV' };

class InvalidExpression extends Error {}

/** Devuelven null si la expresión no se entiende por completo. */
export const parseCondition = (tokens: readonly Token[]): Expression | null =>
  attempt(tokens, (p) => p.condition(0));

export const parseArithmetic = (tokens: readonly Token[]): Expression | null => {
  const expression = attempt(tokens, (p) => p.arithmetic(0));
  return expression?.some((t) => t.kind === 'string') ? null : expression;
};

function attempt(tokens: readonly Token[], run: (parser: ExpressionParser) => void): Expression | null {
  const parser = new ExpressionParser(tokens);
  try {
    run(parser);
    return parser.finish();
  } catch (error) {
    if (error instanceof InvalidExpression) return null;
    throw error;
  }
}

class ExpressionParser {
  private readonly cursor: TokenCursor;
  private readonly output: Expression = [];

  constructor(tokens: readonly Token[]) {
    this.cursor = new TokenCursor(tokens);
  }

  finish(): Expression {
    if (!this.cursor.done) throw new InvalidExpression();
    return this.output;
  }

  condition(depth: number): void {
    this.conjunction(depth);
    while (this.cursor.eatKeyword('OR')) {
      this.operator('OR');
      this.conjunction(depth);
    }
  }

  arithmetic(depth: number): void {
    this.factor(depth);
    for (;;) {
      const token = this.cursor.peek();
      const operator = token?.type === 'OPERATOR' ? ARITHMETIC[token.value] : undefined;
      if (!operator) return;
      this.cursor.advance();
      this.operator(operator);
      this.factor(depth);
    }
  }

  private conjunction(depth: number): void {
    this.negation(depth);
    while (this.cursor.eatKeyword('AND')) {
      this.operator('AND');
      this.negation(depth);
    }
  }

  private negation(depth: number): void {
    if (!this.cursor.eatKeyword('NOT')) return this.simpleCondition(depth);
    this.operator('NOT');
    this.output.push({ kind: 'paren', value: '(' });
    this.simpleCondition(depth);
    this.output.push({ kind: 'paren', value: ')' });
  }

  private simpleCondition(depth: number): void {
    if (this.groupHoldsCondition()) this.group(depth, () => this.condition(depth + 1));
    else this.relation(depth);
  }

  private relation(depth: number): void {
    this.arithmetic(depth);
    this.cursor.eatKeyword('IS');
    const negated = this.cursor.eatKeyword('NOT');
    const operator = this.relationOperator();
    this.operator(negated ? NEGATED[operator]! : operator);
    this.arithmetic(depth);
  }

  private relationOperator(): Operator {
    const token = this.cursor.peek();
    const symbol = token?.type === 'OPERATOR' ? RELATIONS[token.value] : undefined;
    if (symbol) {
      this.cursor.advance();
      return symbol;
    }
    if (this.cursor.eatKeyword('EQUAL', 'EQUALS')) {
      this.cursor.eatKeyword('TO');
      return 'EQ';
    }
    const greater = this.cursor.eatKeyword('GREATER');
    if (!greater && !this.cursor.eatKeyword('LESS')) throw new InvalidExpression();
    this.cursor.eatKeyword('THAN');
    if (isKeyword(this.cursor.peek(), 'OR') && isKeyword(this.cursor.peek(1), 'EQUAL')) {
      this.cursor.advance();
      this.cursor.advance();
      this.cursor.eatKeyword('TO');
      return greater ? 'GTE' : 'LTE';
    }
    return greater ? 'GT' : 'LT';
  }

  private factor(depth: number): void {
    if (this.cursor.eatSymbol('-')) this.operator('NEG');
    if (this.at('(')) return this.group(depth, () => this.arithmetic(depth + 1));
    const operand = this.cursor.operand();
    // Un paréntesis tras un nombre es un subíndice: TABLA(1).
    if (!operand || this.at('(')) throw new InvalidExpression();
    this.output.push(operand);
  }

  private group(depth: number, content: () => void): void {
    if (depth >= MAX_DEPTH) throw new InvalidExpression();
    this.cursor.advance();
    this.output.push({ kind: 'paren', value: '(' });
    content();
    if (!this.cursor.eatSymbol(')')) throw new InvalidExpression();
    this.output.push({ kind: 'paren', value: ')' });
  }

  /** Distingue "(A > 0)", una condición, de "(A + 1) > 0", una operación. */
  private groupHoldsCondition(): boolean {
    if (!this.at('(')) return false;
    let level = 0;
    for (let i = 0; ; i++) {
      const token = this.cursor.peek(i);
      if (!token) return false;
      if (token.type === 'PUNCTUATION' && token.value === '(') level++;
      if (token.type === 'PUNCTUATION' && token.value === ')' && --level === 0) return false;
      if (token.type === 'OPERATOR' && token.value in RELATIONS) return true;
      if (isKeyword(token, 'AND', 'OR', 'NOT', 'IS', 'GREATER', 'LESS', 'EQUAL', 'EQUALS')) return true;
    }
  }

  private at(symbol: string): boolean {
    const token = this.cursor.peek();
    return token?.type === 'PUNCTUATION' && token.value === symbol;
  }

  private operator(value: Operator): void {
    this.output.push({ kind: 'op', value });
  }
}
