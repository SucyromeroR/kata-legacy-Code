import type { LoggerPort } from '../../../application/ports/logger.port';
import type { MigrateCodePort } from '../../../application/ports/migrate-code.port';
import { InvalidMigrationError, MigrationTimeoutError } from '../../../domain/errors/migration-errors';
import { parseMigrationRequest } from '../request-security/request-validation';
import { HttpError } from './http-error';

export interface ApiRequest {
  readonly requestId: string;
  readonly body: unknown;
}

export interface ApiResponse {
  readonly status: number;
  readonly body: unknown;
}

/** Lógica del API, independiente de Express y de Lambda. */
export class ApiController {
  constructor(
    private readonly migrateCode: MigrateCodePort,
    private readonly logger: LoggerPort,
  ) {}

  migrate(request: ApiRequest): Promise<ApiResponse> {
    return this.respond(request, async () => {
      const { source, target } = parseMigrationRequest(request.body);
      return this.migrateCode.execute({ requestId: request.requestId, source, target });
    });
  }

  private async respond({ requestId }: ApiRequest, action: () => Promise<unknown>): Promise<ApiResponse> {
    try {
      return { status: 200, body: await action() };
    } catch (error) {
      const { status, message } = toHttpError(error);
      this.logger.log(status >= 500 ? 'error' : 'warn', 'request_failed', {
        requestId,
        status,
        error: error instanceof Error ? error.constructor.name : 'unknown',
      });
      return { status, body: { error: message, requestId } };
    }
  }
}

function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof InvalidMigrationError) return new HttpError(400, error.message);
  if (error instanceof MigrationTimeoutError) return new HttpError(422, 'La migración superó el tiempo límite.');
  return new HttpError(500, 'Ocurrió un error interno.');
}
