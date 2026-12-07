export type LogLevel = 'info' | 'warn' | 'error';

/** Solo admite datos simples: nunca se registra el código fuente. */
export interface LoggerPort {
  log(level: LogLevel, event: string, data: Record<string, string | number | string[]>): void;
}
