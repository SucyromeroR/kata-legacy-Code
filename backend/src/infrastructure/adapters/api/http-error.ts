import { AuthenticationError, InvalidRequestError } from '../../../application/errors/application-errors';
import { InvalidMigrationError, MigrationTimeoutError } from '../../../domain/errors/migration-errors';

/** Error cuyo mensaje se puede mostrar al cliente. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Único lugar donde los errores internos se convierten en códigos HTTP. */
export function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof AuthenticationError) return new HttpError(401, error.message);
  if (error instanceof InvalidRequestError || error instanceof InvalidMigrationError) return new HttpError(400, error.message);
  if (error instanceof MigrationTimeoutError) return new HttpError(422, 'La migración superó el tiempo límite.');
  return new HttpError(500, 'Ocurrió un error interno.');
}
