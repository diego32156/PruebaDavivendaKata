import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIf } from '@angular/common';
import { ProductService } from '../core/services/product.service';
import { CartService } from '../core/services/cart.service';
import { Product } from '../core/models/product.model';


@Component({
  selector: 'app-product-detail-page',
  standalone: true,
  imports: [NgIf, RouterLink],
  templateUrl: './product-detail-page.component.html'
})
export class ProductDetailPageComponent implements OnInit {
  product?: Product;
  loading = false;
  error = '';

  constructor(
    private route: ActivatedRoute,
    private ps: ProductService,
    private cart: CartService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) { this.error = 'ID inválido'; return; }

    this.loading = true;
    this.ps.detail(id).subscribe({
      next: (p) => (this.product = p),
      error: () => (this.error = 'Producto no encontrado'),
      complete: () => (this.loading = false)
    });
  }

  add() {
    if (!this.product) return;
    try {
      this.cart.add(this.product, 1);
      alert('Agregado al carrito');
    } catch (e: any) {
      alert(e.message);
    }
  }
}
