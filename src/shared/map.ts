import { z } from 'zod';

// The map contract between the server, the page and an AI agent.
// This is a temporary shape for S02. S03 (the core engine) replaces it with the real tree.

export const MapNodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

export const MapLinkSchema = z.object({
  source: z.string().min(1),
  target: z.string().min(1),
});

export const CodeMapSchema = z
  .object({
    repo: z.string().min(1),
    nodes: z.array(MapNodeSchema),
    links: z.array(MapLinkSchema),
  })
  .superRefine((map, ctx) => {
    const ids = new Set(map.nodes.map((node) => node.id));
    map.links.forEach((link, index) => {
      for (const end of ['source', 'target'] as const) {
        if (!ids.has(link[end])) {
          ctx.addIssue({ code: 'custom', path: ['links', index, end], message: `unknown node id: ${link[end]}` });
        }
      }
    });
  });

export type MapNode = z.infer<typeof MapNodeSchema>;
export type MapLink = z.infer<typeof MapLinkSchema>;
export type CodeMap = z.infer<typeof CodeMapSchema>;
