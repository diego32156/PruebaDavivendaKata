import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { CartItem } from '../models/cart.model';
import { Product } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly key = 'kata_cart';
  private readonly _items$ = new BehaviorSubject<CartItem[]>(this.load());
  readonly items$ = this._items$.asObservable();

  private load(): CartItem[] {
    try {
      return JSON.parse(localStorage.getItem(this.key) || '[]');
    } catch {
      return [];
    }
  }

  private save(items: CartItem[]) {
    localStorage.setItem(this.key, JSON.stringify(items));
    this._items$.next(items);
  }

  getSnapshot() {
    return this._items$.value;
  }

  add(product: Product, qty = 1) {
    const items = this.getSnapshot();
    const idx = items.findIndex(i => i.product.id === product.id);

    const currentQty = idx >= 0 ? items[idx].qty : 0;
    const nextQty = currentQty + qty;

    if (nextQty > product.stock) throw new Error('No hay stock suficiente');

    if (idx >= 0) items[idx] = { ...items[idx], qty: nextQty };
    else items.push({ product, qty });

    this.save([...items]);
  }

  update(productId: number, qty: number) {
    const items = this.getSnapshot().map(i => {
      if (i.product.id !== productId) return i;
      if (qty <= 0) return null;
      if (qty > i.product.stock) throw new Error('No hay stock suficiente');
      return { ...i, qty };
    }).filter(Boolean) as CartItem[];

    this.save(items);
  }

  remove(productId: number) {
    this.save(this.getSnapshot().filter(i => i.product.id !== productId));
  }

  clear() {
    this.save([]);
  }

  total(): number {
    return this.getSnapshot().reduce((acc, i) => acc + (Number(i.product.price) * i.qty), 0);
  }
}
