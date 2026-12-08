import { chargeCard } from '../billing/charge-card.ts';
import { findOrder } from '../orders/find-order.ts';

export function printOldReport(id: string): void {
  console.log(findOrder(id).total, chargeCard(id));
}
