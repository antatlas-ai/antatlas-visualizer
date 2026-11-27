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

export const CodeMapSchema = z
  .object({
    repo: z.string().min(1),
    language: z.string().min(1),
    /** The entry file, from the repo root. */
    entry: z.string().min(1),
    root: TreeNodeSchema,
  })
  .superRefine((map, context) => {
    const ids = new Set<string>();
    const refs: string[] = [];
    const visit = (node: TreeNode) => {
      if (ids.has(node.id)) context.addIssue({ code: 'custom', message: `duplicate node id: ${node.id}` });
      ids.add(node.id);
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
  });

export type CodeMap = z.infer<typeof CodeMapSchema>;
