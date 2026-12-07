import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export const MIGRATIONS_URL = `${environment.apiUrl}/api/migrations`;

export interface MigrationResult {
  readonly code: string;
  readonly report: {
    readonly rulesApplied: { ruleId: string; name: string; occurrences: number; lines: number[] }[];
    readonly warnings: { code: string; severity: 'low' | 'medium' | 'high'; line: number; message: string }[];
    readonly stats: { totalLines: number; migratedLines: number; unsupportedLines: number; coveragePercent: number };
  };
}

@Injectable({ providedIn: 'root' })
export class MigrationService {
  private readonly http = inject(HttpClient);

  migrate(source: string, target: string): Observable<MigrationResult> {
    return this.http.post<MigrationResult>(MIGRATIONS_URL, { source, target });
  }
}
