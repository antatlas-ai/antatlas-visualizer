import { z } from 'zod';

/** The path of the feature file from the root of the analysed repo. */
export const FEATURE_FILE_PATH = '.antatlas/features.json';

// The feature file gives a name to a branch of the tree. A person or an AI agent writes it.
// A name from this file wins over a guessed name.
// `file` is the path from the repo root. `function` is the name of a node in that file
// (for example `UserController.login`). Without `function`, the entry is the load of the file.
// `line` (1-based) selects one of two functions with the same name in one file.
// `description` tells what the feature does, from its workflow and its relations.
export const FeatureFileSchema = z.object({
  features: z.array(
    z.object({
      name: z.string().min(1),
      description: z.string().min(1).optional(),
      file: z.string().min(1),
      function: z.string().min(1).optional(),
      line: z.number().int().min(1).optional(),
    }),
  ),
});

export type FeatureFile = z.infer<typeof FeatureFileSchema>;
export type NamedFeature = FeatureFile['features'][number];
