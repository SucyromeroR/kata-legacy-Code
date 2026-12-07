import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorMessage } from '../core/services/error-message';
import { MigrationResult, MigrationService } from '../core/services/migration.service';
import { EXAMPLES } from '../examples/examples';

@Component({
  selector: 'app-migration',
  imports: [FormsModule],
  templateUrl: './migration.component.html',
  styleUrl: './migration.component.scss',
})
export class Migration {
  private readonly migrations = inject(MigrationService);

  protected readonly examples = EXAMPLES;
  protected readonly severities = { high: 'Alta', medium: 'Media', low: 'Baja' };
  protected readonly source = signal('');
  protected readonly target = signal('node');
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly result = signal<MigrationResult | null>(null);

  protected useExample(source: string): void {
    this.source.set(source);
    this.result.set(null);
    this.error.set('');
  }

  protected migrate(): void {
    this.loading.set(true);
    this.error.set('');
    this.result.set(null);
    this.migrations.migrate(this.source(), this.target()).subscribe({
      next: (result) => {
        this.loading.set(false);
        this.result.set(result);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(errorMessage(error));
      },
    });
  }
}
