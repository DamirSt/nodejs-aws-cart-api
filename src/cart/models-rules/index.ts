import { CartItem } from '../models';

export function calculateCartTotal(items: CartItem[]): number {
  return items.length
    ? items.reduce((acc: number, { product, count }: CartItem) => {
        const price = typeof product?.price === 'number' ? product.price : 0;

        return (acc += price * count);
      }, 0)
    : 0;
}
