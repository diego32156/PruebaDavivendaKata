import { Component, OnInit } from '@angular/core';
import { NgFor, NgIf, DatePipe, CurrencyPipe } from '@angular/common';
import { OrderService } from '../core/services/order.service';
import { Order } from '../core/models/order.model';


@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [NgIf, NgFor, DatePipe, CurrencyPipe],
  templateUrl: './orders-page.component.html'
})
export class OrdersPageComponent implements OnInit {
  orders: Order[] = [];
  loading = false;
  error = '';

  constructor(private os: OrderService) {}

  ngOnInit(): void {
    this.loading = true;
    this.os.myOrders().subscribe({
      next: (data) => (this.orders = data),
      error: (err) => (this.error = err?.error?.message || 'No se pudieron cargar tus órdenes'),
      complete: () => (this.loading = false)
    });
  }
}
