import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { CheckoutPayload } from '../models/cart.model';
import { Order } from '../models/order.model';


@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(private http: HttpClient) {}

  checkout(payload: CheckoutPayload) {
    return this.http.post(`${environment.apiUrl}/checkout`, payload);
  }

  myOrders() {
    return this.http.get<Order[]>(`${environment.apiUrl}/orders/me`);
  }
}
