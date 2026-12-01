import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { z } from 'zod';
import type { LanguageModel, LanguageModelRequest } from '../../src/name-and-describe-features/language-model.ts';

// A small TypeScript repo with one large feature (S32): `runApp` calls 16 functions in 16 files.
// Each function has a name of one word: the engine guesses no group from these names. The entry of
// the feature file gives `runApp` a name and a description.

const STEP_NAMES = [
  'alpha',
  'bravo',
  'charlie',
  'delta',
  'echo',
  'foxtrot',
  'golf',
  'hotel',
  'india',
  'juliett',
  'kilo',
  'lima',
  'mike',
  'november',
  'oscar',
  'papa',
];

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
  choose: (choosableIds: string[]) => string[] = (choosableIds) => choosableIds.slice(0, 2);

  async ask<T>(request: LanguageModelRequest<T>): Promise<T> {
    this.requests.push(request as LanguageModelRequest<unknown>);
    if (!('subFeatures' in (request.schema as unknown as z.ZodObject).shape)) throw new Error('not a split');
    const ids = this.choose(listChoosableIds(request as LanguageModelRequest<unknown>));
    const subFeatures = ids.map((id) => ({ id, name: `Use ${id}`, description: `Uses ${id}.` }));
    return request.schema.parse({ subFeatures });
  }
}
