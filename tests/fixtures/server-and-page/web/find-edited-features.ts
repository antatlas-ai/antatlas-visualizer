import type { CodeMap } from '../shared/map-contract.ts';

export function findEditedFeatures(map: CodeMap): string {
  return `edited ${map.name}`;
}
