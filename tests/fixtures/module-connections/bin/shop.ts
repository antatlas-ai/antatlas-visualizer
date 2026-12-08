import { refundOrder } from '../src/billing/refund-order.ts';
import { placeOrder } from '../src/orders/place-order.ts';

const [command = 'order'] = process.argv.slice(2);
if (command === 'refund') refundOrder('o1');
else placeOrder('o1');
