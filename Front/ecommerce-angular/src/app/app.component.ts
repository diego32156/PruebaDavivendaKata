import { Component, OnInit } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { NgIf, AsyncPipe } from '@angular/common';
import { AuthService } from './core/services/auth.service';
import { CartService } from './core/services/cart.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NgIf, RouterLink, AsyncPipe],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {

  isLogged = false;
  cartCount$ = this.cart.items$;

  constructor(
    private auth: AuthService,
    private cart: CartService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.isLogged = this.auth.isLoggedIn();
  }

  logout() {
    this.auth.logout();
    this.isLogged = false;
    this.router.navigateByUrl('/');
  }

  getCartCount(items: any[]) {
    return items?.reduce((acc, i) => acc + i.qty, 0) || 0;
  }
}
