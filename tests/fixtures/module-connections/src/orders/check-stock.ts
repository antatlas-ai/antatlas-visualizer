export function checkStock(id: string): boolean {
  return countItems(id) > 0;
}

function countItems(id: string): number {
  return id.length;
}
