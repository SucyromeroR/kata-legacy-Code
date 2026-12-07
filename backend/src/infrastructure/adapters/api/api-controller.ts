import type { AuthenticationPort } from '../../../application/ports/authentication.port';
import type { EncryptionPort } from '../../../application/ports/encryption.port';
import type { LoggerPort } from '../../../application/ports/logger.port';
import type { MigrateCodePort } from '../../../application/ports/migrate-code.port';
import { parseMigrationRequest, textField } from '../request-security/request-validation';
import { toHttpError } from './http-error';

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
    private readonly authentication: AuthenticationPort,
    private readonly encryption: EncryptionPort,
    private readonly logger: LoggerPort,
  ) {}

  login(request: ApiRequest): Promise<ApiResponse> {
    return this.respond(request, async () => ({
      token: await this.authentication.login(textField(request.body, 'username'), textField(request.body, 'password')),
    }));
  }

  migrate(request: ApiRequest): Promise<ApiResponse> {
    return this.respond(request, async () => {
      await this.authentication.verify(bearerToken(request.authorization));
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

function bearerToken(authorization: string | undefined): string | undefined {
  return authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : undefined;
}
