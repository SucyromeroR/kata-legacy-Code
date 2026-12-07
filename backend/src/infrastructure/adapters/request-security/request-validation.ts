import { InvalidRequestError } from '../../../application/errors/application-errors';

export function field(body: unknown, name: string): unknown {
  return typeof body === 'object' && body !== null && Object.hasOwn(body, name) ? (body as Record<string, unknown>)[name] : undefined;
}

export function textField(body: unknown, name: string): string {
  const value = field(body, name);
  if (typeof value !== 'string') throw new InvalidRequestError(`El campo ${name} es obligatorio.`);
  return value;
}

export interface MigrationRequest {
  readonly source: string;
  readonly target: string;
  readonly clientPublicKey: unknown;
}

/** Recibe el contenido ya descifrado. */
export function parseMigrationRequest(message: string): MigrationRequest {
  const body = parseJson(message);
  return { source: textField(body, 'source'), target: textField(body, 'target'), clientPublicKey: field(body, 'clientPublicKey') };
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new InvalidRequestError('La petición no es válida.');
  }
}
