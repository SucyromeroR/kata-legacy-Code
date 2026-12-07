import type { Token } from '../models/token';
import { KEYWORDS } from './keywords';

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isLetter = (c: string | undefined): boolean =>
  c !== undefined && ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'));
const isWordChar = (c: string | undefined): boolean => isDigit(c) || isLetter(c) || c === '-' || c === '_';

/**
 * Recorre la línea carácter por carácter, una sola vez. No usa expresiones
 * regulares, así que ninguna entrada puede provocar backtracking (ReDoS).
 */
export function tokenizeLine(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < text.length) {
    const c = text[i]!;

    if (c.trim() === '') {
      i++;
    } else if (c === '*' && text[i + 1] === '>') {
      break;
    } else if (c === '"' || c === "'") {
      let value = '';
      let closed = false;
      i++;
      while (i < text.length) {
        if (text[i] !== c) {
          value += text[i++];
        } else if (text[i + 1] === c) {
          value += c;
          i += 2;
        } else {
          closed = true;
          i++;
          break;
        }
      }
      tokens.push({ type: closed ? 'STRING' : 'UNKNOWN', value });
    } else if (isDigit(c) || isLetter(c)) {
      const start = i;
      while (isWordChar(text[i])) i++;
      const word = text.slice(start, i).toUpperCase();
      if ([...word].every(isDigit)) {
        if (text[i] === '.' && isDigit(text[i + 1])) {
          i++;
          while (isDigit(text[i])) i++;
        }
        tokens.push({ type: 'NUMBER', value: text.slice(start, i) });
      } else {
        tokens.push({ type: KEYWORDS.has(word) ? 'KEYWORD' : 'IDENTIFIER', value: word });
      }
    } else {
      const pair = text.slice(i, i + 2);
      if (pair === '>=' || pair === '<=' || pair === '<>') {
        tokens.push({ type: 'OPERATOR', value: pair });
        i += 2;
      } else if (pair === '**') {
        tokens.push({ type: 'UNKNOWN', value: pair });
        i += 2;
      } else {
        const type = '><=+-*/'.includes(c) ? 'OPERATOR' : '().,;'.includes(c) ? 'PUNCTUATION' : 'UNKNOWN';
        tokens.push({ type, value: c });
        i++;
      }
    }
  }
  return tokens;
}
