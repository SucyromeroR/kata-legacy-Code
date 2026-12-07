import type { AstNode } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { migrated, warning, type Rule } from './rule';

export class ParagraphCallRule implements Rule {
  readonly id = 'R5';
  readonly name = 'Llamadas';

  matches({ tokens }: Statement): boolean {
    return tokens.length === 2 && isKeyword(tokens[0], 'PERFORM') && tokens[1]!.type === 'IDENTIFIER';
  }

  toNode(statement: Statement): AstNode {
    const name = statement.tokens[1]!.value;
    const warnings = [
      warning(statement.line, 'W_PARAGRAPH_CALL', 'medium', `Los párrafos no se convierten en funciones: cree la función de ${name}.`),
    ];
    return { ...migrated(this, statement, warnings), kind: 'CallStatement', name, args: [], external: false };
  }
}
