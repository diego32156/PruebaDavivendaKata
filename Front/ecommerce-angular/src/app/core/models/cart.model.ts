import { Product } from "./product.model";


export interface CartItem {
  product: Product;
  qty: number;
}

export interface CheckoutPayload {
  address: string;
  items: { product_id: number; qty: number }[];
}
