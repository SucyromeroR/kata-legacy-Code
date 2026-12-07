export type TokenType =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'OPERATOR'
  | 'NUMBER'
  | 'STRING'
  | 'PUNCTUATION'
  | 'UNKNOWN';

export interface Token {
  readonly type: TokenType;
  readonly value: string;
}

export interface SourceLine {
  readonly number: number;
  readonly raw: string;
}

/** Sentencia COBOL: normalmente una línea, o varias si la sentencia continúa. */
export interface Statement {
  readonly line: number;
  readonly lines: SourceLine[];
  /** Sin el punto final. */
  readonly tokens: Token[];
  /** En COBOL el punto cierra todos los bloques abiertos. */
  readonly endsSentence: boolean;
}

export function isKeyword(token: Token | undefined, ...values: string[]): boolean {
  return token?.type === 'KEYWORD' && values.includes(token.value);
}
