import { HttpError } from '../api/http-error';

export function field(body: unknown, name: string): unknown {
  return typeof body === 'object' && body !== null && Object.hasOwn(body, name) ? (body as Record<string, unknown>)[name] : undefined;
}

export function textField(body: unknown, name: string): string {
  const value = field(body, name);
  if (typeof value !== 'string') throw new HttpError(400, `El campo ${name} es obligatorio.`);
  return value;
}

export function parseMigrationRequest(body: unknown): { source: string; target: string } {
  return { source: textField(body, 'source'), target: textField(body, 'target') };
}
