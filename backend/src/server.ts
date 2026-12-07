import { createApp } from './infrastructure/adapters/express-api/app';

const port = Number(process.env.PORT ?? 3000);

createApp().listen(port, (error?: Error) => {
  if (error) {
    throw error;
  }
  console.log(`API escuchando en el puerto ${port}`);
});
