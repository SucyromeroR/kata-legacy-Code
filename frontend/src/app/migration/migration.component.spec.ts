import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MigrationResult, MigrationService } from '../core/services/migration.service';
import { Migration } from './migration.component';

const result: MigrationResult = {
  code: 'logger.info("<img src=x onerror=alert(1)>");',
  report: {
    rulesApplied: [{ ruleId: 'R1', name: 'Condicionales', occurrences: 2, lines: [1, 7] }],
    warnings: [{ code: 'W_GO_TO', severity: 'high', line: 3, message: 'Reestructure el flujo.' }],
    stats: { totalLines: 4, migratedLines: 3, unsupportedLines: 1, coveragePercent: 75 },
  },
};

describe('Migration', () => {
  const migrate = vi.fn();

  async function run() {
    TestBed.configureTestingModule({ providers: [{ provide: MigrationService, useValue: { migrate } }] });
    const fixture = TestBed.createComponent(Migration);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const examples = element.querySelectorAll<HTMLButtonElement>('.examples button');
    expect(examples.length).toBe(3);
    examples[0].click();
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('button.primary')!.click();
    await fixture.whenStable();
    return element;
  }

  it('muestra el código y el reporte', async () => {
    migrate.mockReturnValue(of(result));
    const element = await run();
    expect(migrate).toHaveBeenCalledWith(expect.stringContaining('IF AMOUNT > 0'), 'node');
    for (const text of ['75', 'Condicionales', 'W_GO_TO', 'Reestructure el flujo.']) expect(element.textContent).toContain(text);
  });

  it('muestra el código como texto, nunca como HTML', async () => {
    migrate.mockReturnValue(of(result));
    const element = await run();
    expect(element.querySelector('pre code')!.textContent).toBe(result.code);
    expect(element.querySelector('img')).toBeNull();
  });

  it('muestra el error si la migración falla', async () => {
    migrate.mockReturnValue(throwError(() => new Error('fallo')));
    const element = await run();
    expect(element.querySelector('[role=alert]')?.textContent).toContain('Ocurrió un error');
  });
});
