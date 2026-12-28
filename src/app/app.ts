import { HlmSpinner } from '@spartan-ng/helm/spinner';
import { CurrentUser } from './features/auth/current-user';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet, HlmSpinner],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly restoring = inject(CurrentUser).restoring;
}
