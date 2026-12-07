// Arranca el backend y el frontend a la vez. Ctrl+C detiene ambos.
import { spawn } from 'node:child_process';

// Sin entrada de teclado: así ninguna herramienta se queda esperando una respuesta.
const children = ['backend', 'frontend'].map((workspace) => spawn('npm', ['start', '-w', workspace], { stdio: ['ignore', 'inherit', 'inherit'] }));
const stop = () => children.forEach((child) => child.kill('SIGTERM'));

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of children) {
  child.on('exit', (code) => {
    stop();
    if (code) process.exitCode = code;
  });
}
