import { Component, inject } from '@angular/core';
import { AuthService } from './core/services/auth.service';
import { Login } from './login/login.component';
import { Migration } from './migration/migration.component';

@Component({
  selector: 'app-root',
  imports: [Login, Migration],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
}
