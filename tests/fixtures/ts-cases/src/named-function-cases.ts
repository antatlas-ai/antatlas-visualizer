export function inTable(): void {}
export function inObject(): void {}
export function asShorthand(): void {}
export function inOwnArrow(): void {}
export function inOwnMethod(): void {}
export function inOwnAccessor(): void {}
export function inCondition(): void {}
export function inOtherCondition(): void {}
export function inList(): void {}
export function inNamespace(): void {}
export function inReturn(): void {}
export function inExport(): void {}
export function inField(): void {}
export function inDecorator(): void {}
export function inInterfaceCase(): void {}

export function mark(text: TemplateStringsArray): string {
  return text.join('');
}

export interface Case {
  run(): void;
}

export function runCase(value: Case): void {
  value.run();
}

export class InterfaceCase implements Case {
  run(): void {
    inInterfaceCase();
  }

  get size(): number {
    return 1;
  }

  #secret(): void {}

  onEnd = (): void => this.#secret();
}

export class FieldCase {
  field = inField();
}

function decorate(_value: unknown, _context: ClassMethodDecoratorContext): void {
  inDecorator();
}

export class DecoratedCase {
  @decorate
  list(): void {}
}

export class TypeOnlyCase {
  runInType(): void {}
}
