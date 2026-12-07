import { Component, inject } from '@angular/core';
import { AuthService } from './core/services/auth.service';
import { Login } from './login/login';
import { Migration } from './migration/migration';

@Component({
  selector: 'app-root',
  imports: [Login, Migration],
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
}
