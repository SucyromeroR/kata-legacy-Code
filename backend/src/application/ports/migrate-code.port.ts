import type { MigrationReport } from '../../domain/models/report';

export interface MigrateCodeCommand {
  readonly requestId: string;
  readonly source: string;
  readonly target: string;
}

export interface MigrateCodeResult {
  readonly code: string;
  readonly report: MigrationReport;
}

/** Lo que el sistema ofrece al exterior. */
export interface MigrateCodePort {
  execute(command: MigrateCodeCommand): MigrateCodeResult;
}
