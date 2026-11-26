import type { CodeMap } from '../shared/map.ts';

// A fixed demo tree. It proves the path server → page until the core engine (S03) exists.
export function demoMap(repoName: string): CodeMap {
  return {
    repo: repoName,
    nodes: [
      { id: 'repo', label: repoName },
      { id: 'feature-a', label: 'Demo feature A' },
      { id: 'feature-b', label: 'Demo feature B' },
      { id: 'step-a1', label: 'Demo step A1' },
      { id: 'file-a1', label: 'src/demo-a1.ts' },
    ],
    links: [
      { source: 'repo', target: 'feature-a' },
      { source: 'repo', target: 'feature-b' },
      { source: 'feature-a', target: 'step-a1' },
      { source: 'step-a1', target: 'file-a1' },
    ],
  };
}
