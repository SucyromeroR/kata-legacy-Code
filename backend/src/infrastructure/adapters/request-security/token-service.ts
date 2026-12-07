import { createHash, timingSafeEqual } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import { AuthenticationError } from '../../../application/errors/application-errors';
import type { AuthenticationPort } from '../../../application/ports/authentication.port';
import type { SecretsPort } from '../../../application/ports/secrets.port';

const ISSUER = 'legacy2modern';
const AUDIENCE = 'legacy2modern-web';
const MIN_SECRET_LENGTH = 32;

/** Login simulado para la demo. En AWS lo reemplazaría Cognito. */
export class TokenService implements AuthenticationPort {
  constructor(
    private readonly user: string,
    private readonly secrets: SecretsPort,
  ) {}

  async login(username: string, password: string): Promise<string> {
    const validUser = sameText(username, this.user);
    const validPassword = sameText(password, await this.secrets.get('DEMO_PASSWORD'));
    if (!validUser || !validPassword) throw new AuthenticationError('Usuario o contraseña incorrectos.');

    return new SignJWT()
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(this.user)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(await this.key());
  }

  async verify(token: string | undefined): Promise<void> {
    const key = await this.key();
    try {
      await jwtVerify(token ?? '', key, {
        algorithms: ['HS256'],
        issuer: ISSUER,
        audience: AUDIENCE,
        requiredClaims: ['exp', 'sub'],
      });
    } catch {
      throw new AuthenticationError('Debe iniciar sesión.');
    }
  }

  private async key(): Promise<Uint8Array> {
    const secret = new TextEncoder().encode(await this.secrets.get('JWT_SECRET'));
    if (secret.length < MIN_SECRET_LENGTH) throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');
    return secret;
  }
}

/** Compara en tiempo constante para no dar pistas por el tiempo de respuesta. */
function sameText(a: string, b: string): boolean {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}
