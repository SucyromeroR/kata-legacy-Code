import { createApp } from './infrastructure/adapters/express-api/app';
import { createController } from './infrastructure/composition-root';

const port = Number(process.env.PORT ?? 3000);

createApp(createController()).listen(port, (error?: Error) => {
  if (error) throw error;
  console.log(`API escuchando en el puerto ${port}`);
});
