export type Severity = 'low' | 'medium' | 'high';

export interface Warning {
  readonly code: string;
  readonly severity: Severity;
  readonly line: number;
  readonly message: string;
}

export interface AppliedRule {
  readonly ruleId: string;
  readonly name: string;
  readonly occurrences: number;
  readonly lines: number[];
}

export interface MigrationReport {
  readonly rulesApplied: AppliedRule[];
  readonly warnings: Warning[];
  readonly stats: {
    readonly totalLines: number;
    readonly migratedLines: number;
    readonly unsupportedLines: number;
    readonly coveragePercent: number;
  };
}
