import type { FeatureTag } from './layout-feature-tree.ts';

/** The marks of a feature as words, each with its sign and its color. */
export function FeatureTags({ tags }: { tags: readonly FeatureTag[] }) {
  return (
    <>
      {tags.map((tag) => (
        <span key={tag.word} className={`feature-tag ${tag.className}`}>
          {tag.sign} {tag.word}
        </span>
      ))}
    </>
  );
}
