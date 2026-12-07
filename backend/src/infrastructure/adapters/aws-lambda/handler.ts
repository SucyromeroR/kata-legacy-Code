import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { ApiController } from '../api/api-controller';
import { HttpError } from '../api/http-error';
import { parseJson } from '../request-security/request-validation';

const MAX_BODY_BYTES = 150 * 1024;

type LambdaResponse = APIGatewayProxyStructuredResultV2 & { body: string };

export function createHandler(getController: () => Promise<ApiController>) {
  return async (event: APIGatewayProxyEventV2): Promise<LambdaResponse> => {
    try {
      const route = `${event.requestContext.http.method} ${event.rawPath}`;
      if (route === 'GET /health') return respond(200, { status: 'ok' });
      if (route !== 'POST /api/auth/login' && route !== 'POST /api/migrations') throw new HttpError(404, 'Ruta no encontrada.');

      const body = readBody(event);
      const controller = await getController();
      const request = { requestId: event.requestContext.requestId, authorization: event.headers.authorization, body };
      const response = await (route === 'POST /api/auth/login' ? controller.login(request) : controller.migrate(request));
      return respond(response.status, response.body);
    } catch (error) {
      return error instanceof HttpError
        ? respond(error.status, { error: error.message })
        : respond(500, { error: 'Ocurrió un error interno.' });
    }
  };
}

function readBody(event: APIGatewayProxyEventV2): unknown {
  const raw = Buffer.from(event.body ?? '', event.isBase64Encoded ? 'base64' : 'utf8');
  if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, 'La petición es demasiado grande.');
  return parseJson(raw.toString('utf8'));
}

function respond(statusCode: number, body: unknown): LambdaResponse {
  return { statusCode, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify(body) };
}
