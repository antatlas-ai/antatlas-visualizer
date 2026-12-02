// The functions that this file names without a call (S40a). Each case has a function of its own in
// named-function-cases.ts.
import * as cases from './named-function-cases.ts';
import {
  asShorthand,
  type Case,
  DecoratedCase,
  FieldCase,
  InterfaceCase,
  inExport,
  mark,
  runCase,
  type TypeOnlyCase,
} from './named-function-cases.ts';

const table: Record<string, () => void> = { first: cases.inTable };
export const options = {
  run: cases.inObject,
  asShorthand,
  ownArrow: () => cases.inOwnArrow(),
  ownMethod() {
    cases.inOwnMethod();
  },
  get ownAccessor() {
    return cases.inOwnAccessor();
  },
};
export const chosen = process.argv[2] ? cases.inCondition : cases.inOtherCondition;
export const list = [cases.inList];
export const { inNamespace } = cases;
const fileCase: Case = new InterfaceCase();

function chooseCase(): () => void {
  return cases.inReturn;
}

// A name in a type is not code, and the name of a declaration or an export does not use a function.
export function readTypes(_value: TypeOnlyCase): void {}
export const declaredOnly = (): void => {};
export { inExport };

chooseCase();
runCase(fileCase);
table[process.argv[3] ?? '']?.();
mark`text`;
export const classes = [new FieldCase(), DecoratedCase];
