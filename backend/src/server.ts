import { createApp } from './infrastructure/adapters/express-api/app';
import { createController } from './infrastructure/composition-root';
import { loadConfig } from './infrastructure/config/config';

const config = loadConfig();

createApp(createController(config), config).listen(config.port, (error?: Error) => {
  if (error) throw error;
  console.log(`API escuchando en el puerto ${config.port}`);
});
