import { Component } from '@angular/core';

import { RouterLink } from '@angular/router';
import { AsyncPipe, NgFor, NgIf } from '@angular/common';
import { CartService } from '../core/services/cart.service';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [RouterLink, AsyncPipe, NgFor, NgIf],
  templateUrl: './cart-page.component.html'
})
export class CartPageComponent {
  items$ = this.cart.items$;

  constructor(private cart: CartService) {}

  total() {
    return this.cart.total();
  }

  update(id: number, qty: string) {
    try { this.cart.update(id, Number(qty)); } catch (e: any) { alert(e.message); }
  }

  remove(id: number) {
    this.cart.remove(id);
  }
}
