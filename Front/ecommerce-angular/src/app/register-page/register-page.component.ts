import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIf } from '@angular/common';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [FormsModule,NgIf],
  templateUrl: './register-page.component.html'
})
export class RegisterPageComponent {
  name = '';
  email = '';
  password = '';
  loading = false;
  error = '';

  constructor(private auth: AuthService, private router: Router) {}

  submit(): void {
    this.error = '';
    if (this.name.trim().length < 2) {
      this.error = 'Nombre inválido';
      return;
    }
    if (!this.email.includes('@')) {
      this.error = 'Email inválido';
      return;
    }
    if (this.password.length < 6) {
      this.error = 'Password mínimo 6 caracteres';
      return;
    }

    this.loading = true;
    this.auth.register({ name: this.name.trim(), email: this.email.trim(), password: this.password }).subscribe({
      next: () => {
        // Después de registrar, redirige al login
        this.router.navigateByUrl('/login');
      },
      error: (err) => {
        this.error = err?.error?.message || 'No se pudo registrar';
      },
      complete: () => (this.loading = false)
    });
  }
}
