import type { Warning } from './report';
import type { SourceLine } from './token';

export type Operator =
  | 'EQ' | 'NEQ' | 'GT' | 'LT' | 'GTE' | 'LTE'
  | 'AND' | 'OR' | 'NOT'
  | 'ADD' | 'SUB' | 'MUL' | 'DIV' | 'NEG';

export type Operand = { readonly kind: 'var' | 'number' | 'string'; readonly value: string };

export type Term =
  | Operand
  | { readonly kind: 'op'; readonly value: Operator }
  | { readonly kind: 'paren'; readonly value: '(' | ')' };

/** Secuencia de términos ya validada. No contiene sintaxis de ningún lenguaje destino. */
export type Expression = Term[];

export type DataType = 'integer' | 'decimal' | 'text';

export interface NodeBase {
  readonly line: number;
  readonly lines: SourceLine[];
  /** null cuando ninguna regla migró la sentencia. */
  readonly ruleId: string | null;
  readonly warnings: Warning[];
}

export type IfStatement = NodeBase & {
  readonly kind: 'IfStatement';
  readonly condition: Expression;
  readonly thenBody: AstNode[];
  readonly elseBody: AstNode[];
};
export type LoopStatement = NodeBase & {
  readonly kind: 'LoopStatement';
  readonly condition: Expression;
  readonly body: AstNode[];
};
export type AssignStatement = NodeBase & { readonly kind: 'AssignStatement'; readonly target: string; readonly value: Expression };
export type VariableDeclaration = NodeBase & {
  readonly kind: 'VariableDeclaration';
  readonly name: string;
  readonly type: DataType;
  readonly initial: Operand;
  readonly negative: boolean;
};
export type ArithmeticStatement = NodeBase & {
  readonly kind: 'ArithmeticStatement';
  readonly target: string;
  readonly expression: Expression;
  /** El destino es entero y COBOL descarta los decimales. */
  readonly truncate: boolean;
};
export type CallStatement = NodeBase & {
  readonly kind: 'CallStatement';
  readonly name: string;
  readonly args: Operand[];
  readonly external: boolean;
};
export type DisplayStatement = NodeBase & { readonly kind: 'DisplayStatement'; readonly parts: Operand[] };
/** Una sentencia, o un bloque completo, que se conserva como comentario. */
export type UnsupportedStatement = NodeBase & { readonly kind: 'UnsupportedStatement' };

export type AstNode =
  | IfStatement
  | LoopStatement
  | AssignStatement
  | VariableDeclaration
  | ArithmeticStatement
  | CallStatement
  | DisplayStatement
  | UnsupportedStatement;

export interface Program {
  readonly body: AstNode[];
}
