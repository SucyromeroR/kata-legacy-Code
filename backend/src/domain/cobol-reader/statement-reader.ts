import { isKeyword, type SourceLine, type Statement, type Token } from '../models/token';
import { tokenizeLine } from './tokenizer';

export interface ReadResult {
  readonly statements: Statement[];
  /** Líneas con código: no cuenta vacías ni comentarios. */
  readonly codeLines: number;
}

const isPeriod = (t: Token | undefined): boolean => t?.type === 'PUNCTUATION' && t.value === '.';

export function readStatements(source: string, checkpoint: () => void = () => {}): ReadResult {
  const statements: Statement[] = [];
  let codeLines = 0;

  source.split(/\r\n|\n|\r/).forEach((raw, index) => {
    checkpoint();
    const text = stripSequenceNumber(raw);
    const trimmed = text.trim();
    if (trimmed === '' || trimmed.startsWith('*')) return;

    codeLines++;
    const line: SourceLine = { number: index + 1, raw: raw.trim() };
    const tokens = tokenizeLine(text);
    const previous = statements.at(-1);

    if (previous && continues(previous, tokens)) {
      previous.lines.push(line);
      const { body, endsSentence } = splitPeriod(tokens);
      for (const token of body) previous.tokens.push(token);
      statements[statements.length - 1] = { ...previous, endsSentence };
    } else if (isKeyword(tokens[0], 'ELSE') && tokens.length > 1) {
      statements.push(toStatement(line, tokens.slice(0, 1)), toStatement(line, tokens.slice(1)));
    } else {
      statements.push(toStatement(line, tokens));
    }
  });

  return { statements, codeLines };
}

function toStatement(line: SourceLine, tokens: Token[]): Statement {
  const { body, endsSentence } = splitPeriod(tokens);
  return { line: line.number, lines: [line], tokens: body, endsSentence };
}

function splitPeriod(tokens: Token[]): { body: Token[]; endsSentence: boolean } {
  return {
    body: isPeriod(tokens.at(-1)) ? tokens.slice(0, -1) : [...tokens],
    endsSentence: tokens.some(isPeriod),
  };
}

/** Formato fijo: columnas 1 a 6 con numeración. */
function stripSequenceNumber(raw: string): string {
  return /^\d{6}(?:[\s*/-]|$)/.test(raw) ? raw.slice(6) : raw;
}

function continues(previous: Statement, tokens: Token[]): boolean {
  const first = previous.tokens[0];
  if (previous.endsSentence || isKeyword(first, 'ELSE') || (first?.type === 'KEYWORD' && first.value.startsWith('END-'))) {
    return false;
  }
  const [head, next] = tokens;
  switch (head?.type) {
    case 'OPERATOR':
    case 'STRING':
      return true;
    case 'PUNCTUATION':
      return head.value === '(' || head.value === ')';
    case 'NUMBER':
      return next?.type !== 'IDENTIFIER' && !isKeyword(next, 'FILLER');
    default:
      if (isKeyword(head, 'NOT')) return !isKeyword(next, 'ON', 'AT', 'INVALID', 'SIZE');
      return isKeyword(
        head, 'AND', 'OR', 'TO', 'FROM', 'BY', 'INTO', 'GIVING', 'USING', 'ROUNDED', 'EQUAL', 'GREATER', 'LESS', 'THEN',
      );
  }
}
