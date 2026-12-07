import { readStatements } from '../../src/domain/cobol-reader/statement-reader';
import type { AstNode } from '../../src/domain/models/ast';
import { SymbolTable } from '../../src/domain/models/symbol-table';
import type { Rule } from '../../src/domain/migration-rules/rule';

/** Aplica una regla a una sola sentencia. */
export function apply(rule: Rule, text: string, symbols = new SymbolTable()): AstNode {
  const statement = readStatements(text).statements[0]!;
  if (!rule.matches(statement)) throw new Error(`La regla no reconoce: ${text}`);
  return rule.toNode(statement, { symbols });
}

export const codes = (node: AstNode): string[] => node.warnings.map((w) => w.code);
