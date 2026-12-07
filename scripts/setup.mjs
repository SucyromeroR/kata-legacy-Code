// Genera las llaves y contraseñas locales. No reemplaza las que ya existen.
import { generateKeyPairSync, randomBytes, createPrivateKey, createPublicKey } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';

const root = join(import.meta.dirname, '..');
const envFile = join(root, '.env');
const frontendFile = join(root, 'frontend/src/environments/environment.ts');

if (!existsSync(envFile)) {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const lines = [
    'PORT=3000',
    'CORS_ORIGIN=http://localhost:4200',
    'DEMO_USER=demo',
    `DEMO_PASSWORD=${randomBytes(9).toString('hex')}`,
    `JWT_SECRET=${randomBytes(32).toString('hex')}`,
    `JWE_PRIVATE_KEY=${Buffer.from(pem).toString('base64')}`,
  ];
  writeFileSync(envFile, `${lines.join('\n')}\n`, { mode: 0o600 });
  console.log('Creado .env. El usuario y la contraseña de la demo están en DEMO_USER y DEMO_PASSWORD.');
}

// La llave pública siempre se deriva de la privada, para que coincidan.
const { JWE_PRIVATE_KEY, PORT } = parseEnv(readFileSync(envFile, 'utf8'));
const publicKey = createPublicKey(createPrivateKey(Buffer.from(JWE_PRIVATE_KEY, 'base64')));
const { kty, n, e } = publicKey.export({ format: 'jwk' });
const content = `// Generado por "npm run setup". Solo contiene datos públicos.
export const environment = {
  apiUrl: 'http://localhost:${PORT}',
  publicKey: ${JSON.stringify({ kty, n, e })},
};
`;
if (!existsSync(frontendFile) || readFileSync(frontendFile, 'utf8') !== content) {
  mkdirSync(dirname(frontendFile), { recursive: true });
  writeFileSync(frontendFile, content);
}
