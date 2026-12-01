import { formatTitle } from './format.ts';

export function saveTask(name: string): void {
  console.log(formatTitle(name));
}
