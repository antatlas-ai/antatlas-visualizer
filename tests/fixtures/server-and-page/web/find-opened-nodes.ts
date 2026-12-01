import type { CodeMap } from '../shared/map-contract.ts';

export function findOpenedNodes(map: CodeMap): string {
  return `opened ${map.name}`;
}
