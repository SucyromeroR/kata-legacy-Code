import type { EncryptionPort } from '../../../application/ports/encryption.port';
import type { LoggerPort } from '../../../application/ports/logger.port';
import type { MigrateCodePort } from '../../../application/ports/migrate-code.port';
import { InvalidMigrationError, MigrationTimeoutError } from '../../../domain/errors/migration-errors';
import { parseMigrationRequest, textField } from '../request-security/request-validation';
import type { TokenService } from '../request-security/token-service';
import { HttpError } from './http-error';

export interface ApiRequest {
  readonly requestId: string;
  readonly authorization?: string | undefined;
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
    private readonly tokens: TokenService,
    private readonly encryption: EncryptionPort,
    private readonly logger: LoggerPort,
  ) {}

  login(request: ApiRequest): Promise<ApiResponse> {
    return this.respond(request, async () => ({
      token: await this.tokens.login(textField(request.body, 'username'), textField(request.body, 'password')),
    }));
  }

  migrate(request: ApiRequest): Promise<ApiResponse> {
    return this.respond(request, async () => {
      await this.tokens.verify(request.authorization);
      const message = await this.encryption.decryptRequest(textField(request.body, 'payload'));
      const { source, target, clientPublicKey } = parseMigrationRequest(message);
      const result = this.migrateCode.execute({ requestId: request.requestId, source, target });
      return { payload: await this.encryption.encryptResponse(JSON.stringify(result), clientPublicKey) };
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
