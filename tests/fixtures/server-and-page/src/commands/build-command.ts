import { readMap } from '../../shared/map-contract.ts';

export function buildCommand(): void {
  console.log(readMap('{"name":"built"}').name);
}
