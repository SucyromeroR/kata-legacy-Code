export interface AuthenticationPort {
  /** Devuelve el token de la sesión. */
  login(username: string, password: string): Promise<string>;
  /** Falla si el token no es válido. */
  verify(token: string | undefined): Promise<void>;
}
