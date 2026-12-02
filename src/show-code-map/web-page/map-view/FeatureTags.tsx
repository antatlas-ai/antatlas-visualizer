import { listFeatureTags } from './layout-feature-tree.ts';
import type { FeatureListItem } from './list-features.ts';

/** The marks of a feature as words, each with its sign and its color. */
export function FeatureTags({ feature }: { feature: FeatureListItem | undefined }) {
  return (
    <>
      {listFeatureTags(feature).map((tag) => (
        <span key={tag.word} className={`feature-tag ${tag.className}`}>
          {tag.sign} {tag.word}
        </span>
      ))}
    </>
  );
}
