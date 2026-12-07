import type { Operand } from '../models/ast';
import { isKeyword, type Token } from '../models/token';

/** Recorre los tokens de una sentencia. */
export class TokenCursor {
  private position = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  get done(): boolean {
    return this.position >= this.tokens.length;
  }

  peek(offset = 0): Token | undefined {
    return this.tokens[this.position + offset];
  }

  advance(): void {
    this.position++;
  }

  eatKeyword(...values: string[]): boolean {
    return this.eatIf(isKeyword(this.peek(), ...values));
  }

  eatSymbol(value: string): boolean {
    const token = this.peek();
    return this.eatIf((token?.type === 'PUNCTUATION' || token?.type === 'OPERATOR') && token.value === value);
  }

  identifier(): string | null {
    const token = this.peek();
    if (token?.type !== 'IDENTIFIER') return null;
    this.advance();
    return token.value;
  }

  operand(): Operand | null {
    const operand = toOperand(this.peek());
    if (operand) this.advance();
    return operand;
  }

  private eatIf(condition: boolean): boolean {
    if (condition) this.advance();
    return condition;
  }
}

function toOperand(token: Token | undefined): Operand | null {
  switch (token?.type) {
    case 'IDENTIFIER':
      return { kind: 'var', value: token.value };
    case 'NUMBER':
      return { kind: 'number', value: token.value };
    case 'STRING':
      return { kind: 'string', value: token.value };
    default:
      if (isKeyword(token, 'ZERO', 'ZEROS', 'ZEROES')) return { kind: 'number', value: '0' };
      if (isKeyword(token, 'SPACE', 'SPACES')) return { kind: 'string', value: '' };
      return null;
  }
}
