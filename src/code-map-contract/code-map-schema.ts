import { z } from 'zod';

// The map contract between the server, the page and an AI agent.
// The map is the tree of the code workflow: the root is the entry point, and each child is a
// function that its parent calls. A map with more than one entry point has the root `repo`: each
// child of it is an entry point (S28b). The tree goes down to the deepest function. Next to the tree, the
// map has the list of the features: each feature points to its nodes of the tree.

// `repo` — the root of a map with more than one entry point: `name` is the name of the repo, and
// `file` is `.`, the repo root. `file` — the load of a module: its top-level code.
export const TreeNodeKindSchema = z.enum(['repo', 'file', 'function', 'method']);

// `repeat` — the function is expanded in another branch; `ref` is the id of that node.
// `recursion` — the function is already on the path from the root; `ref` is the id of that node.
export const TreeNodeMarkSchema = z.enum(['repeat', 'recursion']);

// The source of the name of a feature.
// `guessed` — the engine found the name in the names of the code.
// `file` — the name comes from `.antatlas/features.json` in the repo.
export const FeatureSourceSchema = z.enum(['guessed', 'file']);

// The change of a feature that the user did not review (S21). Only a stored map has it.
// `new` — the feature is not in the earlier map. `changed` — a file of its `modules` changed in a
// commit after the earlier map. The mark stays from one map to the next until the user reviews it.
export const FeatureChangeSchema = z.enum(['new', 'changed']);

export const TreeNodeSchema = z.object({
  /** Unique in the tree. One function can have more than one node (see `mark`). */
  id: z.string().min(1),
  name: z.string().min(1),
  kind: TreeNodeKindSchema,
  /** The path from the repo root, with `/` as the separator. */
  file: z.string().min(1),
  /** 1-based. */
  line: z.number().int().min(1),
  /**
   * The last line of the function (1-based, S52): a change of a line from `line` to `endLine` is a change of the
   * function. Absent: the top-level code of a file, a node of an older map, or a language that does not tell it.
   */
  endLine: z.number().int().min(1).optional(),
  /**
   * `true` — the function has no code: a member of an interface or an abstract method. The caller
   * gives the code that runs. The node has no children, and it is not a feature.
   */
  isAbstract: z.boolean().optional(),
  mark: TreeNodeMarkSchema.optional(),
  ref: z.string().min(1).optional(),
  get children() {
    return z.array(TreeNodeSchema);
  },
});

export type TreeNodeKind = z.infer<typeof TreeNodeKindSchema>;
export type TreeNodeMark = z.infer<typeof TreeNodeMarkSchema>;
export type FeatureSource = z.infer<typeof FeatureSourceSchema>;
export type FeatureChange = z.infer<typeof FeatureChangeSchema>;
export interface TreeNode {
  id: string;
  name: string;
  kind: TreeNodeKind;
  file: string;
  line: number;
  endLine?: number | undefined;
  isAbstract?: boolean | undefined;
  mark?: TreeNodeMark | undefined;
  ref?: string | undefined;
  children: TreeNode[];
}

// The functions of a file that no code of the tree reaches, for example the migrations and dead
// code (S40b), without the tests (S41). Each node is a function with its calls, as in the tree. A mark
// of these nodes can point to a node of the tree: the function also runs that code. They are in no
// feature.
export const UnreachedFileSchema = z.object({
  /** The path from the repo root, with `/` as the separator. */
  file: z.string().min(1),
  nodes: z.array(TreeNodeSchema).min(1),
});

export type UnreachedFile = z.infer<typeof UnreachedFileSchema>;

// The type of a test file. `unit` — it calls the code directly. `integration` — it starts a process or a
// server, or it uses the network or the files on disk. `e2e` — it drives a browser.
export const TestTypeSchema = z.enum(['unit', 'integration', 'e2e']);

export type TestType = z.infer<typeof TestTypeSchema>;

// A test file of the repo and the functions of the product that it calls, also through its helpers (S42a).
// The code of the tests is not on the map (S41). A test that calls no function, for example a test that
// starts the CLI as a process, has an empty list `nodes`.
export const TestFileSchema = z.object({
  /** The path from the repo root, with `/` as the separator. */
  file: z.string().min(1),
  type: TestTypeSchema,
  /** The ids of the nodes of the functions: the nodes without a mark, in the tree or in `unreached`. */
  nodes: z.array(z.string().min(1)),
});

export type TestFile = z.infer<typeof TestFileSchema>;

// A feature: a part of the code with a name. The page, the namer and the AI agent read the list of
// the features, not the tree, to find the features (S15).
// `id` — the id of the feature node: the feature is this node and all of the nodes below it.
// `description` — what the feature does. Only the feature file gives it.
// `nodes` — the feature node first, then its parts: the calls of the parent into the module that the
// feature node loads, with the nodes below them. For example, the entry loads
// `src/name-and-describe-features/index.ts` and then calls `runNamer`. Each part is a sibling of the feature node.
// `parent` — the id of the nearest feature above it, also through the parts of that feature.
// `modules` — the files that the feature touches: its nodes, the nodes below them and the shared
// code that it runs (the target of a `repeat` node below the feature).
// `isStale` — the description is older than the code: a file of `modules` changed in a commit after
// the description. Only a stored map has it (S19b).
// `change` — the change of the code that the user did not review: `new` or `changed` (S21).
// `changedModules` — the files of a `new` or `changed` feature that changed after the last review
// (S24, S25). An empty list: no file of the feature now changed (for example, a change removed a
// module from it). Absent: the page colors the full branch, green for `new` and blue for `changed`.
// `newModules` — the files of `changedModules` that did not exist at the last review (S25): the page
// makes their nodes green, and the nodes of the other changed files blue.
// `changedSince` — the commit of the last view of the user: the commit of the earlier map when the
// mark started (S50). The changes of `changedModules` go from it to the commit of the map. Absent: a
// mark without `changedModules`, or a mark from before S50.
// `changedFunctions` — the functions of the feature itself (without the features below it) that changed after
// the last view (S52): the file, the name and the first line at the commit of the map. A function of the file
// `file` with the name of the file is its top-level code. Absent: a mark of the rule by file (before S52).
export const ChangedFunctionSchema = z.object({
  file: z.string().min(1),
  name: z.string().min(1),
  line: z.number().int().min(1),
});

export const FeatureSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    source: FeatureSourceSchema,
    description: z.string().min(1).optional(),
    nodes: z.array(z.string().min(1)).min(1),
    parent: z.string().min(1).optional(),
    modules: z.array(z.string().min(1)).min(1),
    isStale: z.boolean().optional(),
    change: FeatureChangeSchema.optional(),
    changedModules: z.array(z.string().min(1)).optional(),
    newModules: z.array(z.string().min(1)).optional(),
    changedSince: z.string().min(1).optional(),
    changedFunctions: z.array(ChangedFunctionSchema).min(1).optional(),
  })
  .refine((feature) => feature.changedModules === undefined || feature.change !== undefined, {
    message: 'Only a new or changed feature has changedModules.',
    path: ['changedModules'],
  })
  .refine((feature) => feature.changedSince === undefined || feature.changedModules !== undefined, {
    message: 'Only a feature with changedModules has changedSince.',
    path: ['changedSince'],
  })
  .refine(
    ({ changedModules, changedFunctions }) =>
      changedFunctions === undefined ||
      (changedModules !== undefined && changedFunctions.every(({ file }) => changedModules.includes(file))),
    { message: 'The file of each changed function is in changedModules.', path: ['changedFunctions'] },
  )
  .refine(
    ({ changedModules, newModules }) =>
      newModules === undefined ||
      (changedModules !== undefined && newModules.every((file) => changedModules.includes(file))),
    { message: 'Each file of newModules is in changedModules.', path: ['newModules'] },
  );

export type Feature = z.infer<typeof FeatureSchema>;
export type ChangedFunction = z.infer<typeof ChangedFunctionSchema>;

export const CodeMapSchema = z
  .object({
    repo: z.string().min(1),
    language: z.string().min(1),
    /** The entry file, from the repo root. With more than one entry file, the first of `entries`. */
    entry: z.string().min(1),
    /**
     * All of the entry files, the main entry file first. Only a map with more than one entry file has
     * it: then the root is a node `repo`. Use `listMapEntries` to read the entry files of a map.
     */
    entries: z.array(z.string().min(1)).min(2).optional(),
    /**
     * The target branch and its commit that the map shows. Only a stored map
     * (`.antatlas/map.json`) has them: a map that the server builds in memory shows the working tree.
     */
    branch: z.string().min(1).optional(),
    commit: z.string().min(1).optional(),
    root: TreeNodeSchema,
    /** The features of the tree, in the order of the tree. */
    features: z.array(FeatureSchema),
    /** The functions that are not in the tree, in the order of the files. Absent: none, or an older map. */
    unreached: z.array(UnreachedFileSchema).min(1).optional(),
    /** The test files, in the order of their paths. Absent: none, or an older map. */
    tests: z.array(TestFileSchema).min(1).optional(),
  })
  .superRefine((map, context) => {
    const report = (message: string) => context.addIssue({ code: 'custom', message });
    const ids = new Set<string>();
    let refs: string[] = [];
    /** The id of the parent node of each node; the root has none. */
    const parentIdOf = new Map<string, string | undefined>([[map.root.id, undefined]]);
    /** The nodes with a mark: a test points to the node of the function, not to a mark. */
    const markedIds = new Set<string>();
    const visit = (node: TreeNode) => {
      if (ids.has(node.id)) context.addIssue({ code: 'custom', message: `duplicate node id: ${node.id}` });
      ids.add(node.id);
      for (const child of node.children) parentIdOf.set(child.id, node.id);
      if ((node.mark === undefined) !== (node.ref === undefined)) {
        context.addIssue({ code: 'custom', message: `node ${node.id}: "mark" and "ref" must come together` });
      }
      if (node.mark !== undefined && node.children.length > 0) {
        context.addIssue({ code: 'custom', message: `node ${node.id}: a marked node has no children` });
      }
      if (node.ref !== undefined) refs.push(node.ref);
      if (node.mark !== undefined) markedIds.add(node.id);
      if (node.kind === 'repo' && node !== map.root) report(`node ${node.id}: only the root is a node "repo"`);
      node.children.forEach(visit);
    };
    visit(map.root);
    if (map.entries === undefined) {
      if (map.root.kind === 'repo') report('the root is a node "repo", but the map has no "entries"');
    } else {
      if (map.entries[0] !== map.entry) report('"entry" is not the first of "entries"');
      if (new Set(map.entries).size !== map.entries.length) report('an entry file comes two times in "entries"');
      if (map.root.kind !== 'repo') report('a map with "entries" has the root "repo"');
      else if (
        !isSameFileList(
          map.root.children.map((child) => child.file),
          map.entries,
        )
      ) {
        report('the children of the root "repo" are not the entry files of "entries"');
      }
    }
    const checkRefs = () => {
      for (const ref of refs) {
        if (!ids.has(ref)) context.addIssue({ code: 'custom', message: `unknown node id in "ref": ${ref}` });
      }
    };
    checkRefs();
    const featureIds = new Set<string>();
    /** The feature of each part. A part has one feature only: the page moves a part below its feature. */
    const featureIdByPartId = new Map<string, string>();
    for (const feature of map.features) {
      if (featureIds.has(feature.id)) report(`duplicate feature id: ${feature.id}`);
      featureIds.add(feature.id);
      if (feature.nodes[0] !== feature.id) report(`feature ${feature.id}: the first node is not the feature node`);
      if (new Set(feature.nodes).size !== feature.nodes.length) report(`feature ${feature.id}: a node comes two times`);
      if (feature.isStale && feature.description === undefined) {
        report(`feature ${feature.id}: "isStale" without a description`);
      }
      for (const nodeId of feature.nodes) {
        if (!ids.has(nodeId)) report(`feature ${feature.id}: unknown node id ${nodeId}`);
        else if (nodeId !== feature.id && parentIdOf.get(nodeId) !== parentIdOf.get(feature.id)) {
          report(`feature ${feature.id}: the node ${nodeId} is not a sibling of the feature node`);
        }
      }
      for (const partId of feature.nodes.slice(1)) {
        const otherFeatureId = featureIdByPartId.get(partId);
        if (otherFeatureId !== undefined && otherFeatureId !== feature.id) {
          report(`feature ${feature.id}: the node ${partId} is also a part of the feature ${otherFeatureId}`);
        }
        featureIdByPartId.set(partId, feature.id);
      }
    }
    // The check of the tree and of the features is above: they do not point to an unreached function.
    refs = [];
    for (const { nodes } of map.unreached ?? []) nodes.forEach(visit);
    checkRefs();
    const testFiles = new Set<string>();
    for (const { file, nodes } of map.tests ?? []) {
      if (testFiles.has(file)) report(`duplicate test file: ${file}`);
      testFiles.add(file);
      for (const nodeId of nodes) {
        if (!ids.has(nodeId)) report(`test ${file}: unknown node id ${nodeId}`);
        else if (markedIds.has(nodeId)) report(`test ${file}: the node ${nodeId} is a mark`);
      }
    }
    const featureById = new Map(map.features.map((feature) => [feature.id, feature]));
    const findParent = (feature: Feature): Feature | undefined =>
      feature.parent === undefined ? undefined : featureById.get(feature.parent);
    for (const feature of map.features) {
      if (feature.parent === undefined) continue;
      if (feature.parent === feature.id || !featureIds.has(feature.parent)) {
        report(`feature ${feature.id}: the parent ${feature.parent} is not another feature`);
        continue;
      }
      // The page and the namer follow `parent` to the top: a cycle never stops.
      const above = new Set([feature.id]);
      for (let current = findParent(feature); current; current = findParent(current)) {
        if (above.has(current.id)) {
          report(`feature ${feature.id}: the parents make a cycle`);
          break;
        }
        above.add(current.id);
      }
    }
  });

export type CodeMap = z.infer<typeof CodeMapSchema>;

/** True when the two lists have the same files in the same order. */
export function isSameFileList(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((file, index) => file === second[index]);
}

/** The entry files of a map, the main entry file first. A map with one entry file has no `entries`. */
export function listMapEntries(map: Pick<CodeMap, 'entry' | 'entries'>): string[] {
  return map.entries ?? [map.entry];
}
