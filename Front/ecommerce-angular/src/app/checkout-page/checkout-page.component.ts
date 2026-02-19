import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CartService } from '../core/services/cart.service';
import { OrderService } from '../core/services/order.service';

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [NgFor, NgIf, FormsModule],
  templateUrl: './checkout-page.component.html'
})
export class CheckoutPageComponent {
  address = '';
  loading = false;

  constructor(private cart: CartService, private os: OrderService, private router: Router) {}

  items() {
    return this.cart.getSnapshot();
  }

  total() {
    return this.cart.total();
  }

  pay() {
    const snapshot = this.cart.getSnapshot();
    if (snapshot.length === 0) return alert('Carrito vacío');
    if (this.address.trim().length < 8) return alert('Dirección inválida');

    const payload = {
      address: this.address,
      items: snapshot.map(i => ({ product_id: i.product.id, qty: i.qty }))
    };

    this.loading = true;
    this.os.checkout(payload).subscribe({
      next: () => {
        this.cart.clear();
        alert('Compra realizada ✅');
        this.router.navigateByUrl('/orders');
      },
      error: (err) => {
        alert(err?.error?.message || 'Error en checkout');
      },
      complete: () => this.loading = false
    });
  }
}
