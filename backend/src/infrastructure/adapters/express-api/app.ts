import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type Express, type RequestHandler } from 'express';
import type { ApiController, ApiRequest, ApiResponse } from '../api/api-controller';

export function createApp(controller: ApiController): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '150kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.post('/api/auth/login', handle((request) => controller.login(request)));
  app.post('/api/migrations', handle((request) => controller.migrate(request)));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada.' });
  });
  app.use(onError);
  return app;
}

function handle(action: (request: ApiRequest) => Promise<ApiResponse>): RequestHandler {
  return async (req, res) => {
    const { status, body } = await action({ requestId: randomUUID(), authorization: req.get('authorization'), body: req.body });
    res.status(status).json(body);
  };
}

/** Errores previos al controlador, como un JSON roto o un cuerpo muy grande. */
const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error?.status === 413 ? 413 : error?.status >= 400 && error?.status < 500 ? 400 : 500;
  const messages = { 400: 'La petición no es válida.', 413: 'La petición es demasiado grande.', 500: 'Ocurrió un error interno.' };
  res.status(status).json({ error: messages[status] });
};
