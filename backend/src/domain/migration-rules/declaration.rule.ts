import { TokenCursor } from '../cobol-reader/token-cursor';
import type { AstNode, DataType, Operand } from '../models/ast';
import { isKeyword, type Statement } from '../models/token';
import { migrated, unsupported, warning, type Rule, type RuleContext } from './rule';

const MAX_SAFE_DIGITS = 15;

interface Declaration {
  readonly name: string;
  readonly type: DataType;
  readonly digits: number;
  readonly packed: boolean;
  readonly negative: boolean;
  readonly initial: Operand;
}

export class DeclarationRule implements Rule {
  readonly id = 'R3';
  readonly name = 'Asignación';

  matches({ tokens: [level, name] }: Statement): boolean {
    return (
      level?.type === 'NUMBER' && level.value.length <= 2 && (name?.type === 'IDENTIFIER' || isKeyword(name, 'FILLER'))
    );
  }

  toNode(statement: Statement, { symbols }: RuleContext): AstNode {
    if (statement.tokens.some((t) => isKeyword(t, 'REDEFINES'))) {
      return unsupported(statement, 'REDEFINES comparte memoria entre variables y no tiene equivalente en Node.', 'W_REDEFINES');
    }
    const declaration = parse(statement);
    if (!declaration) return unsupported(statement, 'Declaración no soportada: requiere migración manual.');

    const { name, type, digits, packed, negative, initial } = declaration;
    if (!symbols.declare(name, type, packed)) {
      return unsupported(statement, `La variable ${name} ya está declarada.`, 'W_DUPLICATE_VARIABLE');
    }
    const warnings =
      type === 'integer' && digits > MAX_SAFE_DIGITS
        ? [warning(statement.line, 'W_UNSAFE_INTEGER', 'high', `${name} admite ${digits} dígitos y number puede perder exactitud: use BigInt.`)]
        : [];
    return { ...migrated(this, statement, warnings), kind: 'VariableDeclaration', name, type, initial, negative };
  }
}

function parse({ tokens }: Statement): Declaration | null {
  const level = Number(tokens[0]!.value);
  if (!((level >= 1 && level <= 49) || level === 77)) return null;

  const cursor = new TokenCursor(tokens.slice(1));
  const name = cursor.identifier();
  if (!name) return null;

  let picture: { type: DataType; digits: number } | null = null;
  let packed = false;
  let negative = false;
  let initial: Operand | null = null;

  while (!cursor.done) {
    if (cursor.eatKeyword('PIC', 'PICTURE')) {
      cursor.eatKeyword('IS');
      picture = parsePicture(cursor);
      if (!picture) return null;
    } else if (cursor.eatKeyword('VALUE')) {
      cursor.eatKeyword('IS');
      negative = cursor.eatSymbol('-');
      initial = cursor.operand();
      if (!initial || initial.kind === 'var') return null;
    } else if (cursor.eatKeyword('USAGE')) {
      cursor.eatKeyword('IS');
    } else if (cursor.eatKeyword('COMP-3', 'PACKED-DECIMAL')) {
      packed = true;
    } else if (cursor.eatKeyword('COMP-1', 'COMP-2')) {
      picture = { type: 'decimal', digits: 0 };
    } else if (!cursor.eatKeyword('COMP', 'COMP-5', 'BINARY', 'DISPLAY')) {
      return null;
    }
  }
  if (!picture) return null;

  const literal = picture.type === 'text' ? 'string' : 'number';
  if ((initial && initial.kind !== literal) || (negative && literal === 'string')) return null;
  initial ??= { kind: literal, value: literal === 'string' ? '' : '0' };
  return { name, ...picture, packed, negative, initial };
}

function parsePicture(cursor: TokenCursor): { type: DataType; digits: number } | null {
  let text = '';
  for (let token = cursor.peek(); token && token.type !== 'KEYWORD'; token = cursor.peek()) {
    text += token.value;
    cursor.advance();
  }
  if (/^(?:[XA](?:\(\d{1,4}\))?)+$/.test(text)) return { type: 'text', digits: 0 };
  if (!/^S?(?:9(?:\(\d{1,4}\))?)*(?:V(?:9(?:\(\d{1,4}\))?)+)?$/.test(text) || !text.includes('9')) return null;

  return { type: text.includes('V') ? 'decimal' : 'integer', digits: countDigits(text) };
}

/** Suma las posiciones: 9(7) son 7 y 99 son 2. */
function countDigits(picture: string): number {
  let total = 0;
  for (const part of picture.replace(/[SV]/g, '').matchAll(/9(?:\((\d+)\))?/g)) total += part[1] ? Number(part[1]) : 1;
  return total;
}
