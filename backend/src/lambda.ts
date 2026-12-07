import type { ApiController } from './infrastructure/adapters/api/api-controller';
import { createHandler } from './infrastructure/adapters/aws-lambda/handler';
import { createController } from './infrastructure/composition-root';
import { loadConfig } from './infrastructure/config/config';

// Se conserva entre invocaciones de la misma instancia.
let controller: ApiController | null = null;

export const handler = createHandler(async () => (controller ??= createController(loadConfig())));
