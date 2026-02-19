import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { ProductsPageComponent } from './products-page/products-page.component';
import { CartPageComponent } from './cart-page/cart-page.component';
import { CheckoutPageComponent } from './checkout-page/checkout-page.component';
import { ProductDetailPageComponent } from './product-detail-page/product-detail-page.component';
import { LoginPageComponent } from './login-page/login-page.component';
import { RegisterPageComponent } from './register-page/register-page.component';
import { OrdersPageComponent } from './orders-page/orders-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: ProductsPageComponent },
  { path: 'products/:id', component: ProductDetailPageComponent },
  { path: 'cart', component: CartPageComponent },

  { path: 'checkout', component: CheckoutPageComponent, canActivate: [authGuard] },
  { path: 'orders', component: OrdersPageComponent, canActivate: [authGuard] },

  { path: 'login', component: LoginPageComponent },
  { path: 'register', component: RegisterPageComponent },

  { path: '**', redirectTo: '' }
];
