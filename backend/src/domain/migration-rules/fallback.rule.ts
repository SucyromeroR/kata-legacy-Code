import type { AstNode } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { unsupported, type Rule } from './rule';

/** Comodín: conserva como comentario lo que ninguna regla reconoce. */
export class FallbackRule implements Rule {
  readonly id = 'S0';
  readonly name = 'No soportado';

  matches(): boolean {
    return true;
  }

  toNode(statement: Statement): AstNode {
    const { tokens, endsSentence } = statement;
    if (isKeyword(tokens[0], 'GO')) {
      return unsupported(statement, 'GO TO no tiene equivalente: reestructure el flujo.', 'W_GO_TO');
    }
    if (tokens.length === 1 && tokens[0]!.type === 'IDENTIFIER' && endsSentence) {
      return unsupported(statement, `Inicio del párrafo ${tokens[0]!.value}: conviértalo en una función.`, 'W_PARAGRAPH', 'medium');
    }
    if (isKeyword(tokens[0], 'PROGRAM-ID') || tokens.some((t) => isKeyword(t, 'DIVISION', 'SECTION'))) {
      return unsupported(statement, 'Estructura de COBOL sin equivalente en Node.', 'W_STRUCTURE', 'low');
    }
    return unsupported(statement);
  }
}
