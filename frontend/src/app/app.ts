import { Component, inject } from '@angular/core';
import { AuthService } from './core/services/auth.service';
import { Login } from './login/login';

@Component({
  selector: 'app-root',
  imports: [Login],
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
}
