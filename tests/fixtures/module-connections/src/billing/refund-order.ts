import { findOrder } from '../orders/find-order.ts';
import { formatPrice } from './format-price.ts';

export function refundOrder(id: string): string {
  return formatPrice(-findOrder(id).total);
}
