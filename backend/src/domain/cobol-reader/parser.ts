import { isBlockRule, unsupported, type BlockRule } from '../migration-rules/rule';
import type { RuleRegistry } from '../migration-rules/rule-registry';
import type { AstNode, Program } from '../models/ast';
import type { SourceLine, Statement } from '../models/token';
import { SymbolTable } from '../models/symbol-table';
import { scanScopes } from './open-scopes';

const MAX_DEPTH = 100;

interface OpenBlock {
  readonly rule: BlockRule;
  readonly node: AstNode;
  readonly start: number;
  body: AstNode[];
  inElse: boolean;
  /** No se entiende su estructura: al cerrarse se conserva como comentario. */
  broken: boolean;
}

/** Bloque no soportado en curso: sus sentencias no se migran para no ejecutarlas sin su condición. */
interface SkippedBlock {
  readonly start: number;
  pending: string[];
}

export function parseProgram(
  statements: readonly Statement[],
  rules: RuleRegistry,
  checkpoint: () => void = () => {},
): Program {
  return new Parser(statements, rules).run(checkpoint);
}

class Parser {
  private readonly root: AstNode[] = [];
  private readonly stack: OpenBlock[] = [];
  private readonly symbols = new SymbolTable();
  private skipped: SkippedBlock | null = null;

  constructor(
    private readonly statements: readonly Statement[],
    private readonly rules: RuleRegistry,
  ) {}

  run(checkpoint: () => void): Program {
    this.statements.forEach((statement, index) => {
      checkpoint();
      if (!this.skip(statement, index)) this.process(statement, index);
      if (statement.endsSentence) this.abandonBlocks(0, index + 1);
    });

    const end = this.statements.length;
    if (this.skipped && this.stack.length === 0) this.closeSkipped(end);
    this.abandonBlocks(0, end);
    return { body: this.root };
  }

  private get body(): AstNode[] {
    return this.stack.at(-1)?.body ?? this.root;
  }

  private process(statement: Statement, index: number): void {
    const only = statement.tokens.length === 1 ? statement.tokens[0] : undefined;
    if (only?.type === 'KEYWORD' && only.value === 'ELSE') return this.switchToElse(statement, index);
    if (only?.type === 'KEYWORD' && (only.value === 'END-IF' || only.value === 'END-PERFORM')) {
      return this.closeBlock(statement, only.value, index);
    }

    const rule = this.rules.find(statement);
    let node = rule.toNode(statement, { symbols: this.symbols });
    const tooDeep = isBlockRule(rule) && this.stack.length >= MAX_DEPTH;
    const nestedDeclaration = node.kind === 'VariableDeclaration' && this.stack.length > 0;
    if (tooDeep || nestedDeclaration) node = unsupported(statement);

    if (node.kind === 'UnsupportedStatement') this.addUnsupported(node, statement, index);
    else if (isBlockRule(rule)) {
      this.stack.push({ rule, node, start: index, body: rule.bodyOf(node), inElse: false, broken: false });
    } else this.body.push(node);
  }

  private addUnsupported(node: AstNode, statement: Statement, index: number): void {
    const { pending, stray } = scanScopes(statement.tokens);
    const top = this.stack.at(-1);
    if (stray && top) top.broken = true;
    if (pending.length > 0 && !statement.endsSentence) this.skipped = { start: index, pending };
    else this.body.push(node);
  }

  /** Devuelve true si la sentencia pertenece al bloque no soportado en curso. */
  private skip(statement: Statement, index: number): boolean {
    if (!this.skipped) return false;
    const { pending, stray } = scanScopes(statement.tokens, this.skipped.pending);
    if (stray) {
      this.closeSkipped(index);
      return false;
    }
    this.skipped.pending = pending;
    if (pending.length === 0 || statement.endsSentence) this.closeSkipped(index + 1);
    return true;
  }

  private closeSkipped(end: number): void {
    const { start } = this.skipped!;
    this.skipped = null;
    this.body.push(this.comment(start, end, 'W_UNSUPPORTED_BLOCK', 'Bloque no soportado: se conserva completo para migración manual.'));
  }

  private switchToElse(statement: Statement, index: number): void {
    const position = this.stack.findLastIndex((block) => block.rule.elseBodyOf);
    if (position < 0) return this.addOrphan(statement);
    this.abandonBlocks(position + 1, index);
    const block = this.stack[position]!;
    if (block.inElse) block.broken = true;
    block.inElse = true;
    block.body = block.rule.elseBodyOf!(block.node);
  }

  private closeBlock(statement: Statement, keyword: string, index: number): void {
    const position = this.stack.findLastIndex((block) => block.rule.endKeyword === keyword);
    if (position < 0) return this.addOrphan(statement);
    this.abandonBlocks(position + 1, index);
    const block = this.stack.pop()!;
    this.body.push(
      block.broken
        ? this.comment(block.start, index + 1, 'W_UNSUPPORTED_BLOCK', 'Bloque con estructura no soportada: requiere migración manual.')
        : block.node,
    );
  }

  /** Conserva como comentario los bloques que nunca se cerraron, desde la posición dada. */
  private abandonBlocks(position: number, end: number): void {
    const block = this.stack[position];
    if (!block) return;
    this.skipped = null;
    this.stack.length = position;
    this.body.push(this.comment(block.start, end, 'W_UNCLOSED_BLOCK', 'Bloque sin cierre END: se conserva completo para migración manual.'));
  }

  private addOrphan(statement: Statement): void {
    this.body.push(unsupported(statement, 'ELSE o cierre sin un bloque abierto.', 'W_ORPHAN_END'));
  }

  private comment(start: number, end: number, code: string, message: string): AstNode {
    const lines = new Map<number, SourceLine>();
    for (const statement of this.statements.slice(start, end)) {
      for (const line of statement.lines) lines.set(line.number, line);
    }
    return unsupported({ line: this.statements[start]!.line, lines: [...lines.values()] }, message, code);
  }
}
