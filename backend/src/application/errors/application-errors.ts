// Los mensajes de estos errores se pueden mostrar al cliente.

/** La petición no se entiende o no es válida. */
export class InvalidRequestError extends Error {}

/** Las credenciales o la sesión no son válidas. */
export class AuthenticationError extends Error {}
