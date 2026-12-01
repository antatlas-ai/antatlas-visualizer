import { formatTitle } from './format.ts';

export function Header({ title }: { title: string }) {
  return <h1>{formatTitle(title)}</h1>;
}
