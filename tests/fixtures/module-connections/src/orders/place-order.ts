import { chargeCard } from '../billing/charge-card.ts';
import { checkStock } from './check-stock.ts';

export function placeOrder(id: string): void {
  if (checkStock(id)) chargeCard(id);
}
