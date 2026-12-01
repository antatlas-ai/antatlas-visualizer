import type { CodeMap } from '../shared/map-contract.ts';

export function findMapDifference(map: CodeMap): string {
  return `difference ${map.name}`;
}
