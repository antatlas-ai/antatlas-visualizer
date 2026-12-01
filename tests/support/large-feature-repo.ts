import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import type { LanguageModel, LanguageModelRequest } from '../../src/name-and-describe-features/language-model.ts';

// A small TypeScript repo with one large feature (S32): `runApp` calls 10 functions in 10 files.
// Thus the feature has 11 functions of its own: the namer splits it, and after a split into 2
// sub-features the rest has 9 functions. Each function has a name of one word: the engine guesses
// no group from these names. The entry of the feature file gives `runApp` a name and a description.

const STEP_NAMES = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliett'];

/** The entry of the feature file of the large feature. */
export const LARGE_FEATURE_ENTRY = {
  name: 'Run the app',
  description: 'Runs all of the steps.',
  file: 'src/app.ts',
  function: 'runApp',
};

/** Writes the files of the repo into `folder`, with the feature file. */
export function writeLargeFeatureRepo(folder: string): void {
  mkdirSync(join(folder, 'src'), { recursive: true });
  mkdirSync(join(folder, '.antatlas'), { recursive: true });
  const compilerOptions = { target: 'esnext', module: 'nodenext', strict: true, noEmit: true };
  writeFileSync(
    join(folder, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { ...compilerOptions, allowImportingTsExtensions: true }, include: ['src'] }),
  );
  for (const name of STEP_NAMES) {
    writeFileSync(join(folder, `src/${name}.ts`), `export function ${name}(): number {\n  return 1;\n}\n`);
  }
  const imports = STEP_NAMES.map((name) => `import { ${name} } from './${name}.ts';`).join('\n');
  const calls = STEP_NAMES.map((name) => `${name}()`).join(' + ');
  writeFileSync(
    join(folder, 'src/app.ts'),
    `${imports}\n\nexport function runApp(): number {\n  return ${calls};\n}\n`,
  );
  writeFileSync(join(folder, 'src/index.ts'), "import { runApp } from './app.ts';\n\nrunApp();\n");
  writeFileSync(join(folder, '.antatlas/features.json'), JSON.stringify({ features: [LARGE_FEATURE_ENTRY] }));
}

/** A function of the nested repo: one file for each function, by default with the name of the function. */
interface NestedFunction {
  name: string;
  file?: string;
  calls?: NestedFunction[];
}

const leafFunctions = (...names: string[]): NestedFunction[] => names.map((name) => ({ name }));

/**
 * The calls of the nested repo (S34). `runApp` has 17 functions: the namer splits it into `load` and
 * `show`. `show` has 13 functions: the next round splits it into `header` and `body`, with 6
 * functions each. Thus one run of the namer gives 3 levels of features.
 */
const NESTED_APP: NestedFunction = {
  name: 'runApp',
  file: 'app',
  calls: [
    { name: 'load', calls: leafFunctions('kilo', 'lima') },
    {
      name: 'show',
      calls: [
        { name: 'header', calls: leafFunctions('alpha', 'bravo', 'charlie', 'delta', 'echo') },
        { name: 'body', calls: leafFunctions('foxtrot', 'golf', 'hotel', 'india', 'juliett') },
      ],
    },
  ],
};

/** Writes the nested repo into `folder`, with the entry of `runApp` in the feature file. */
export function writeNestedFeatureRepo(folder: string): void {
  writeLargeFeatureRepo(folder);
  for (const name of STEP_NAMES) rmSync(join(folder, `src/${name}.ts`));
  const writeFunction = ({ name, file = name, calls = [] }: NestedFunction): void => {
    const imports = calls.map((call) => `import { ${call.name} } from './${call.file ?? call.name}.ts';\n`).join('');
    const body = calls.length === 0 ? '1' : calls.map((call) => `${call.name}()`).join(' + ');
    writeFileSync(
      join(folder, `src/${file}.ts`),
      `${imports}\nexport function ${name}(): number {\n  return ${body};\n}\n`,
    );
    calls.forEach(writeFunction);
  };
  writeFunction(NESTED_APP);
}

/** The ids of the lines of the outline of a request (`- [id] name (`), by the name of the node. */
export function findOutlineIds(prompt: string): Map<string, string> {
  return new Map([...prompt.matchAll(/- \[(\S+)\] (\S+) \(/g)].map(([, id, name]) => [name as string, id as string]));
}

/** The ids that a request of a split lets the model choose: the enum of the field `id`. */
export function listChoosableIds(request: LanguageModelRequest<unknown>): string[] {
  const shape = (request.schema as unknown as z.ZodObject).shape;
  const subFeatures = shape.subFeatures as unknown as z.ZodArray<z.ZodObject>;
  return (subFeatures.element.shape.id as unknown as z.ZodEnum).options as string[];
}

/**
 * A fake model for the requests of a split: it chooses the nodes that `choose` gives, by default the
 * first two that it can choose. The name of each is `Use <id>`, and the description is `Uses <id>.`.
 * As the real adapter, it gives the answer through the schema of the request. It refuses the
 * requests of the names.
 */
export class SubFeatureLanguageModel implements LanguageModel {
  readonly modelName = 'fake';
  readonly requests: LanguageModelRequest<unknown>[] = [];
  choose: (choosableIds: string[], prompt: string) => string[] = (choosableIds) => choosableIds.slice(0, 2);

  async ask<T>(request: LanguageModelRequest<T>): Promise<T> {
    this.requests.push(request as LanguageModelRequest<unknown>);
    if (!('subFeatures' in (request.schema as unknown as z.ZodObject).shape)) throw new Error('not a split');
    const ids = this.choose(listChoosableIds(request as LanguageModelRequest<unknown>), request.prompt);
    const subFeatures = ids.map((id) => ({ id, name: `Use ${id}`, description: `Uses ${id}.` }));
    return request.schema.parse({ subFeatures });
  }
}

/** The entries of the feature file of the repo of `writeEmptyLoadRepo`. */
export const EMPTY_LOAD_ENTRIES = [
  { name: 'Updates', description: 'Updates the map.', file: 'src/update/index.ts' },
  { name: 'Update the map', description: 'Builds and stores the map.', file: 'src/update/update-map.ts' },
];

/**
 * A small TypeScript repo in the shape of `update-code-map` (S35): the entry loads `map-file.ts` and
 * `src/update/index.ts`, and calls `runUpdate` of the index. The index loads `update-map.ts`, and only
 * `runUpdate` calls `updateMap` of it. `update-map.ts` loads `map-file.ts` again: its load holds only
 * a `repeat` node, no code. The feature file puts «Update the map» on that load.
 */
export function writeEmptyLoadRepo(folder: string): void {
  mkdirSync(join(folder, 'src/update'), { recursive: true });
  mkdirSync(join(folder, '.antatlas'), { recursive: true });
  const compilerOptions = { target: 'esnext', module: 'nodenext', strict: true, noEmit: true };
  writeFileSync(
    join(folder, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { ...compilerOptions, allowImportingTsExtensions: true }, include: ['src'] }),
  );
  writeFileSync(
    join(folder, 'src/update/map-file.ts'),
    "export const MAP_FILE_PATH = joinPath('.antatlas', 'map.json');\n\nfunction joinPath(folder: string, file: string): string {\n  return [folder, file].join('/');\n}\n",
  );
  writeFileSync(
    join(folder, 'src/index.ts'),
    "import { MAP_FILE_PATH } from './update/map-file.ts';\nimport { runUpdate } from './update/index.ts';\n\nconsole.log(MAP_FILE_PATH, runUpdate());\n",
  );
  writeFileSync(
    join(folder, 'src/update/index.ts'),
    "import { updateMap } from './update-map.ts';\n\nexport function runUpdate(): number {\n  return updateMap();\n}\n",
  );
  writeFileSync(
    join(folder, 'src/update/update-map.ts'),
    "import { MAP_FILE_PATH } from './map-file.ts';\n\nexport function updateMap(): number {\n  return storeMap() + MAP_FILE_PATH.length;\n}\n\nfunction storeMap(): number {\n  return 2;\n}\n",
  );
  writeFileSync(join(folder, '.antatlas/features.json'), JSON.stringify({ features: EMPTY_LOAD_ENTRIES }));
}
