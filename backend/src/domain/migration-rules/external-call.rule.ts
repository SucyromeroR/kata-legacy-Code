import { TokenCursor } from '../cobol-reader/token-cursor';
import type { AstNode, Operand } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { migrated, unsupported, warning, type Rule } from './rule';

export class ExternalCallRule implements Rule {
  readonly id = 'R5';
  readonly name = 'Llamadas';

  matches({ tokens }: Statement): boolean {
    return isKeyword(tokens[0], 'CALL');
  }

  toNode(statement: Statement): AstNode {
    const call = parse(statement);
    if (!call) return unsupported(statement, 'Llamada a un programa externo no soportada.', 'W_EXTERNAL_CALL');

    const { name, args } = call;
    const warnings = [warning(statement.line, 'W_EXTERNAL_CALL', 'high', `Depende del programa externo ${name}, que debe migrarse aparte.`)];
    if (args.length > 0) {
      warnings.push(warning(statement.line, 'W_BY_REFERENCE', 'medium', 'COBOL pasa por referencia y Node por valor: los cambios no vuelven.'));
    }
    return { ...migrated(this, statement, warnings), kind: 'CallStatement', name, args, external: true };
  }
}

function parse({ tokens }: Statement): { name: string; args: Operand[] } | null {
  const program = tokens[1];
  // El nombre se convierte en código, así que solo se aceptan letras, números y guiones.
  if (program?.type !== 'STRING' || !/^[A-Za-z][A-Za-z0-9-]*$/.test(program.value)) return null;

  const cursor = new TokenCursor(tokens.slice(2));
  const args: Operand[] = [];
  if (cursor.eatKeyword('USING')) {
    for (let arg = cursor.identifier(); arg; arg = cursor.identifier()) {
      args.push({ kind: 'var', value: arg });
      cursor.eatSymbol(',');
    }
    if (args.length === 0) return null;
  }
  return cursor.done ? { name: program.value.toUpperCase(), args } : null;
}
