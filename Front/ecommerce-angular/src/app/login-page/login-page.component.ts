import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgIf } from '@angular/common';
import { AuthService } from '../core/services/auth.service';


@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule,NgIf,RouterLink],
  templateUrl: './login-page.component.html'
})
export class LoginPageComponent {
  email = '';
  password = '';
  loading = false;
  error = '';

  constructor(private auth: AuthService, private router: Router) {}

  submit() {
    this.error = '';
    if (!this.email || !this.password) {
      this.error = 'Email y password son obligatorios';
      return;
    }

    this.loading = true;
    this.auth.login({ email: this.email.trim(), password: this.password }).subscribe({
      next: async () => {
        // opcional: validar token llamando /me
        try { await this.auth.me().toPromise(); } catch {}
        this.router.navigateByUrl('/');
      },
      error: (err) => {
        this.error = err?.error?.message || 'Credenciales inválidas';
      },
      complete: () => (this.loading = false)
    });
  }
}
