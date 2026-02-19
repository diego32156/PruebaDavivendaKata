import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Product } from '../models/product.model';


@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private http: HttpClient) {}

  list() {
    return this.http.get<Product[]>(`${environment.apiUrl}/products`);
  }

  detail(id: number) {
    return this.http.get<Product>(`${environment.apiUrl}/products/${id}`);
  }
}
