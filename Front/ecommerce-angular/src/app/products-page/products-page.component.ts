import { Component, OnInit } from '@angular/core';
import { ProductService } from '../core/services/product.service';
import { CartService } from '../core/services/cart.service';
import { Product } from '../core/models/product.model';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';


@Component({
  selector: 'app-products-page',
  standalone: true,
    imports: [CommonModule, RouterModule],
  templateUrl: './products-page.component.html'
})
export class ProductsPageComponent implements OnInit {
  products: Product[] = [];
  error = '';

  constructor(private ps: ProductService, private cart: CartService) {}

  ngOnInit(): void {
    this.ps.list().subscribe({
      next: (data) => this.products = data,
      error: () => this.error = 'No se pudo cargar el catálogo'
    });
  }

  add(p: Product) {
    try {
      this.cart.add(p, 1);
      alert('Agregado al carrito');
    } catch (e: any) {
      alert(e.message);
    }
  }
}
