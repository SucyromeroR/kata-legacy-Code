import type { AstNode, NodeBase, UnsupportedStatement } from '../models/ast';
import type { Severity, Warning } from '../models/report';
import type { SymbolTable } from '../models/symbol-table';
import type { SourceLine, Statement } from '../models/token';

export interface RuleContext {
  readonly symbols: SymbolTable;
}

/** Una regla reconoce un tipo de sentencia y la convierte en un nodo del AST. */
export interface Rule {
  readonly id: string;
  readonly name: string;
  matches(statement: Statement): boolean;
  /** Si no entiende la sentencia completa, devuelve un nodo no soportado. */
  toNode(statement: Statement, context: RuleContext): AstNode;
}

/** Regla que abre un bloque con contenido propio. */
export interface BlockRule extends Rule {
  readonly endKeyword: string;
  bodyOf(node: AstNode): AstNode[];
  /** Solo los bloques que admiten ELSE. */
  elseBodyOf?(node: AstNode): AstNode[];
}

export const isBlockRule = (rule: Rule): rule is BlockRule => 'endKeyword' in rule;

export function warning(line: number, code: string, severity: Severity, message: string): Warning {
  return { code, severity, line, message };
}

export function migrated(rule: Rule, statement: Statement, warnings: Warning[] = []): NodeBase {
  return { line: statement.line, lines: statement.lines, ruleId: rule.id, warnings };
}

export function unsupported(
  source: { readonly line: number; readonly lines: SourceLine[] },
  message = 'Sentencia no soportada: requiere migración manual.',
  code = 'W_UNSUPPORTED',
  severity: Severity = 'high',
): UnsupportedStatement {
  return {
    kind: 'UnsupportedStatement',
    line: source.line,
    lines: source.lines,
    ruleId: null,
    warnings: [warning(source.line, code, severity, message)],
  };
}
