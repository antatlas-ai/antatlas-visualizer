import { CoverageMeter } from './CoverageMeter.tsx';
import { describeFeatureTag, type FeatureTag } from './layout-feature-tree.ts';

/** The marks of a feature as words, each with its sign and its color. The test coverage has a meter (S48). */
export function FeatureTags({ tags }: { tags: readonly FeatureTag[] }) {
  return (
    <>
      {tags.map((tag) =>
        tag.coveragePercent === undefined ? (
          <span key={tag.word} className={`feature-tag ${tag.className}`}>
            {tag.sign} {tag.word}
          </span>
        ) : (
          <span key={tag.word} className={`feature-tag ${tag.className}`} title={describeFeatureTag(tag)}>
            <CoverageMeter percent={tag.coveragePercent} /> {tag.word}
            <span className="visually-hidden"> tested</span>
          </span>
        ),
      )}
    </>
  );
}
