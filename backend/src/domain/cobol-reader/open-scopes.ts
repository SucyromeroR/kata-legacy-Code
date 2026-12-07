import { isKeyword, type Token } from '../models/token';

/** Cierre de una cláusula condicional (ON SIZE ERROR, AT END): cualquier END-verbo. */
export const CLAUSE = 'CLAUSE';

const ENDS: Record<string, string> = {
  IF: 'END-IF', EVALUATE: 'END-EVALUATE', SEARCH: 'END-SEARCH', EXEC: 'END-EXEC', PERFORM: 'END-PERFORM',
};
const BLOCK_ENDS = new Set(Object.values(ENDS));

export interface ScopeScan {
  /** Cierres que faltan, del más externo al más interno. */
  readonly pending: string[];
  /** Hay un ELSE o un cierre que pertenece a un bloque anterior. */
  readonly stray: boolean;
}

/** Calcula qué bloques quedan abiertos después de los tokens dados. */
export function scanScopes(tokens: readonly Token[], initial: readonly string[] = []): ScopeScan {
  const pending = [...initial];
  let stray = false;

  tokens.forEach((token, i) => {
    if (token.type !== 'KEYWORD') return;
    const { value } = token;
    if (value === 'PERFORM' ? opensInlineLoop(tokens, i) : value in ENDS) {
      pending.push(ENDS[value]!);
    } else if (startsClause(tokens, i)) {
      if (pending.at(-1) !== CLAUSE) pending.push(CLAUSE);
    } else if (value === 'ELSE') {
      while (pending.at(-1) === CLAUSE) pending.pop();
      if (pending.at(-1) !== 'END-IF') stray = true;
    } else if (value.startsWith('END-')) {
      const match = pending.lastIndexOf(BLOCK_ENDS.has(value) ? value : CLAUSE);
      if (match >= 0) pending.length = match;
      else if (BLOCK_ENDS.has(value)) stray = true;
    }
  });
  return { pending, stray };
}

/** PERFORM UNTIL abre un bloque; PERFORM NOMBRE-PARRAFO no. */
function opensInlineLoop(tokens: readonly Token[], i: number): boolean {
  const next = tokens[i + 1];
  if (!next || next.type === 'KEYWORD') return true;
  return isKeyword(tokens[i + 2], 'TIMES');
}

function startsClause(tokens: readonly Token[], i: number): boolean {
  const token = tokens[i];
  const next = tokens[i + 1];
  return (
    (isKeyword(token, 'ON') && isKeyword(next, 'SIZE', 'OVERFLOW', 'EXCEPTION')) ||
    (isKeyword(token, 'AT') && isKeyword(next, 'END')) ||
    isKeyword(token, 'INVALID') ||
    (isKeyword(token, 'SIZE') && isKeyword(next, 'ERROR'))
  );
}
