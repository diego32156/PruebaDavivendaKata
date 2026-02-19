import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';

type LoginResponse = { token: string };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenKey = 'kata_token';

  constructor(private http: HttpClient) {}

  private authState = new BehaviorSubject<boolean>(this.isLoggedIn());

  register(payload: { name: string; email: string; password: string }) {
    return this.http.post(`${environment.apiUrl}/auth/register`, payload);
  }

  login(payload: { email: string; password: string }) {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, payload).pipe(
      tap(res => this.setToken(res.token))
    );
  }

  me() {
    return this.http.get(`${environment.apiUrl}/me`);
  }

  setToken(token: string) {
  localStorage.setItem(this.tokenKey, token);
  this.authState.next(true);
}

logout() {
  localStorage.removeItem(this.tokenKey);
  this.authState.next(false);
}

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }
}
