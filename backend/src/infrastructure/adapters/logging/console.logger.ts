import type { LoggerPort, LogLevel } from '../../../application/ports/logger.port';

/** Una línea JSON por evento, lista para CloudWatch o ELK. */
export class ConsoleLogger implements LoggerPort {
  log(level: LogLevel, event: string, data: Record<string, string | number | string[]>): void {
    console.log(JSON.stringify({ time: new Date().toISOString(), level, event, ...data }));
  }
}
