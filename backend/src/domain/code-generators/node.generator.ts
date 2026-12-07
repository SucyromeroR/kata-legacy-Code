import type { AstNode, Expression, Operand, Operator, Program, Term } from '../models/ast';
import type { SourceLine } from '../models/token';
import type { CodeGenerator } from './code-generator';
import { JavaScriptNames } from './javascript-names';

const OPERATORS: Record<Operator, string> = {
  EQ: '===', NEQ: '!==', GT: '>', LT: '<', GTE: '>=', LTE: '<=',
  AND: '&&', OR: '||', NOT: '!', ADD: '+', SUB: '-', MUL: '*', DIV: '/', NEG: '-',
};

// Caracteres de control, saltos de línea Unicode y marcas que invierten el sentido del texto.
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;

export class NodeGenerator implements CodeGenerator {
  readonly target = 'node';

  generate(program: Program): string {
    const lines = new NodeWriter().block(program.body);
    return lines.length === 0 ? '' : `${lines.join('\n')}\n`;
  }
}

class NodeWriter {
  private readonly names = new JavaScriptNames();

  block(nodes: readonly AstNode[]): string[] {
    return nodes.flatMap((node) => this.statement(node));
  }

  private statement(node: AstNode): string[] {
    switch (node.kind) {
      case 'IfStatement': {
        const otherwise = node.elseBody.length > 0 ? ['} else {', ...this.indented(node.elseBody)] : [];
        return [`if (${this.expression(node.condition)}) {`, ...this.indented(node.thenBody), ...otherwise, '}'];
      }
      case 'LoopStatement':
        return [`while (!(${this.expression(node.condition)})) {`, ...this.indented(node.body), '}'];
      case 'VariableDeclaration':
        return [`let ${this.names.get(node.name)} = ${node.negative ? '-' : ''}${this.term(node.initial)};`];
      case 'AssignStatement':
        return [`${this.names.get(node.target)} = ${this.expression(node.value)};`];
      case 'ArithmeticStatement': {
        const value = this.expression(node.expression);
        return [`${this.names.get(node.target)} = ${node.truncate ? `Math.trunc(${value})` : value};`];
      }
      case 'CallStatement': {
        const call = `${this.names.get(node.name)}(${node.args.map((arg) => this.term(arg)).join(', ')});`;
        return node.external ? [...todo(node.lines), call] : [call];
      }
      case 'DisplayStatement':
        return [`logger.info(${this.message(node.parts)});`];
      case 'UnsupportedStatement':
        return todo(node.lines);
    }
  }

  private indented(nodes: readonly AstNode[]): string[] {
    return this.block(nodes).map((line) => `  ${line}`);
  }

  private message(parts: readonly Operand[]): string {
    if (parts.length === 1) return this.term(parts[0]!);
    const text = parts.map((part) =>
      part.kind === 'string' ? escapeUnsafe(part.value.replace(/[\\`]|\$(?=\{)/g, '\\$&')) : `\${${this.term(part)}}`,
    );
    return `\`${text.join('')}\``;
  }

  private expression(terms: Expression): string {
    let output = '';
    let glue = true;
    for (const term of terms) {
      const closes = term.kind === 'paren' && term.value === ')';
      output += (glue || closes ? '' : ' ') + this.term(term);
      glue = (term.kind === 'paren' && term.value === '(') || (term.kind === 'op' && (term.value === 'NOT' || term.value === 'NEG'));
    }
    return output;
  }

  private term(term: Term): string {
    switch (term.kind) {
      case 'var':
        return this.names.get(term.value);
      case 'number':
        // Sin ceros a la izquierda: JavaScript leería 007 como octal.
        return term.value.replace(/^0+(?=\d)/, '');
      case 'string':
        return escapeUnsafe(JSON.stringify(term.value));
      case 'op':
        return OPERATORS[term.value];
      case 'paren':
        return term.value;
    }
  }
}

const todo = (lines: readonly SourceLine[]): string[] =>
  lines.map((line) => `// TODO: migración manual — ${line.raw.replace(UNSAFE_CHARS, ' ')}`);

const escapeUnsafe = (text: string): string =>
  text.replace(UNSAFE_CHARS, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
