import { z } from 'zod';

// The map contract between the server, the page and an AI agent.
// The map is the tree of the code workflow: the root is the entry point, and each child is a
// function that its parent calls. The tree goes down to the deepest function.

export const TreeNodeKindSchema = z.enum(['file', 'function', 'method']);

// `repeat` — the function is expanded in another branch; `ref` is the id of that node.
// `recursion` — the function is already on the path from the root; `ref` is the id of that node.
export const TreeNodeMarkSchema = z.enum(['repeat', 'recursion']);

// A feature is a branch of the tree with a name: the node and all of the nodes below it.
// `guessed` — the engine found the name in the names of the code.
// `file` — the name comes from `.antatlas/features.json` in the repo.
// `description` tells what the feature does. Only the feature file gives it.
// `parts` — the other nodes at the top of the feature, with the nodes below them: the calls of the
// parent into the module that the feature node loads. For example, the entry loads
// `src/namer/main.ts` and then calls `runNamer`. Each part is a sibling of the feature node.
export const FeatureSourceSchema = z.enum(['guessed', 'file']);
export const TreeNodeFeatureSchema = z.object({
  name: z.string().min(1),
  source: FeatureSourceSchema,
  description: z.string().min(1).optional(),
  parts: z.array(z.string().min(1)).min(1).optional(),
});

export const TreeNodeSchema = z.object({
  /** Unique in the tree. One function can have more than one node (see `mark`). */
  id: z.string().min(1),
  name: z.string().min(1),
  kind: TreeNodeKindSchema,
  /** The path from the repo root, with `/` as the separator. */
  file: z.string().min(1),
  /** 1-based. */
  line: z.number().int().min(1),
  mark: TreeNodeMarkSchema.optional(),
  ref: z.string().min(1).optional(),
  /** This node is the top of a feature. */
  feature: TreeNodeFeatureSchema.optional(),
  get children() {
    return z.array(TreeNodeSchema);
  },
});

export type TreeNodeKind = z.infer<typeof TreeNodeKindSchema>;
export type TreeNodeMark = z.infer<typeof TreeNodeMarkSchema>;
export type FeatureSource = z.infer<typeof FeatureSourceSchema>;
export type TreeNodeFeature = z.infer<typeof TreeNodeFeatureSchema>;
export interface TreeNode {
  id: string;
  name: string;
  kind: TreeNodeKind;
  file: string;
  line: number;
  mark?: TreeNodeMark | undefined;
  ref?: string | undefined;
  feature?: TreeNodeFeature | undefined;
  children: TreeNode[];
}

// A feature in the list of the features of the map, next to the tree (S15). The page, the namer and
// the AI agent read this list, not the tree, to find the features.
// `id` — the id of the feature node.
// `nodes` — the feature node first, then its parts: sibling nodes (see `parts` above).
// `parent` — the id of the nearest feature above it, also through the parts of that feature.
// `modules` — the files that the feature touches: its nodes, the nodes below them and the shared
// code that it runs (the target of a `repeat` node below the feature).
export const FeatureSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  source: FeatureSourceSchema,
  description: z.string().min(1).optional(),
  nodes: z.array(z.string().min(1)).min(1),
  parent: z.string().min(1).optional(),
  modules: z.array(z.string().min(1)).min(1),
});

export type Feature = z.infer<typeof FeatureSchema>;

export const CodeMapSchema = z
  .object({
    repo: z.string().min(1),
    language: z.string().min(1),
    /** The entry file, from the repo root. */
    entry: z.string().min(1),
    root: TreeNodeSchema,
    /** The features of the tree, in the order of the tree. */
    features: z.array(FeatureSchema),
  })
  .superRefine((map, context) => {
    const report = (message: string) => context.addIssue({ code: 'custom', message });
    const ids = new Set<string>();
    const refs: string[] = [];
    /** The id of the parent node of each node; the root has none. */
    const parentIdOf = new Map<string, string | undefined>([[map.root.id, undefined]]);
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
      const siblingIds = new Set(node.children.map((child) => child.id));
      for (const child of node.children) {
        for (const part of child.feature?.parts ?? []) {
          if (part === child.id || !siblingIds.has(part)) {
            context.addIssue({ code: 'custom', message: `node ${child.id}: the part ${part} is not a sibling` });
          }
        }
      }
      node.children.forEach(visit);
    };
    if (map.root.feature?.parts) context.addIssue({ code: 'custom', message: 'the root has no siblings for parts' });
    visit(map.root);
    for (const ref of refs) {
      if (!ids.has(ref)) context.addIssue({ code: 'custom', message: `unknown node id in "ref": ${ref}` });
    }
    const featureIds = new Set<string>();
    for (const feature of map.features) {
      if (featureIds.has(feature.id)) report(`duplicate feature id: ${feature.id}`);
      featureIds.add(feature.id);
      if (feature.nodes[0] !== feature.id) report(`feature ${feature.id}: the first node is not the feature node`);
      if (new Set(feature.nodes).size !== feature.nodes.length) report(`feature ${feature.id}: a node comes two times`);
      for (const nodeId of feature.nodes) {
        if (!ids.has(nodeId)) report(`feature ${feature.id}: unknown node id ${nodeId}`);
        else if (nodeId !== feature.id && parentIdOf.get(nodeId) !== parentIdOf.get(feature.id)) {
          report(`feature ${feature.id}: the node ${nodeId} is not a sibling of the feature node`);
        }
      }
    }
    for (const feature of map.features) {
      if (feature.parent !== undefined && (feature.parent === feature.id || !featureIds.has(feature.parent))) {
        report(`feature ${feature.id}: the parent ${feature.parent} is not another feature`);
      }
    }
  });

export type CodeMap = z.infer<typeof CodeMapSchema>;
