import { type FeatureListItem, filterFeatures } from './list-features.ts';

/** A mark of a feature: `new` or `changed` until the user reviews it, `edited` while it has uncommitted files. */
export type FeatureMark = 'new' | 'changed' | 'edited';

/** The number of the features with each mark: below a collapsed group, or in all of the map. */
export type MarksBelow = Record<FeatureMark, number>;

/** One visible line of the grouped feature list. */
export interface FeatureRow {
  feature: FeatureListItem;
  /** The level in the tree of the features: 1 for a feature at the top. */
  level: number;
  /** The number of all of the features below this feature, at each level. */
  featureCountBelow: number;
  /** The list shows the features below this feature. */
  isExpanded: boolean;
  /** The feature does not match the query: the list shows it only for a match below it. */
  isContext: boolean;
  /** The marks of the features below a collapsed group. Absent when the group is open or has no marks. */
  marksBelow?: MarksBelow;
}

/**
 * The visible lines of the feature list, as a tree by `parent` (S27). Without a query and a mark, a
 * group is open only when `expandedIds` has it. With a query, each group is open: the list shows
 * each match, all of the features below a match, and the groups above a match as context. With a
 * mark (the buttons of the header, S29a), the list shows only the matches with this mark, and the
 * groups above them as context.
 */
export function groupFeatures(
  items: readonly FeatureListItem[],
  query: string,
  expandedIds: ReadonlySet<string>,
  mark?: FeatureMark,
): FeatureRow[] {
  const childrenByParentId = groupChildren(items);
  const childrenOf = (item: FeatureListItem): FeatureListItem[] => childrenByParentId.get(item.id) ?? [];
  const isSearch = query.trim() !== '' || mark !== undefined;
  const queryMatchedIds = new Set(filterFeatures(items, query).map((item) => item.id));
  // A feature below a feature that matches the query matches the query too.
  const isQueryMatch = (item: FeatureListItem, isBelowQueryMatch: boolean): boolean =>
    isBelowQueryMatch || queryMatchedIds.has(item.id);
  const isMatch = (item: FeatureListItem, isBelowQueryMatch: boolean): boolean =>
    isQueryMatch(item, isBelowQueryMatch) && (mark === undefined || hasFeatureMark(item, mark));
  const hasMatchBelow = (item: FeatureListItem, isBelowQueryMatch: boolean): boolean => {
    const isChildBelowQueryMatch = isQueryMatch(item, isBelowQueryMatch);
    return childrenOf(item).some(
      (child) => isMatch(child, isChildBelowQueryMatch) || hasMatchBelow(child, isChildBelowQueryMatch),
    );
  };
  const listFeaturesBelow = (item: FeatureListItem): FeatureListItem[] =>
    childrenOf(item).flatMap((child) => [child, ...listFeaturesBelow(child)]);

  const rows: FeatureRow[] = [];
  const addRow = (item: FeatureListItem, level: number, isBelowQueryMatch: boolean): void => {
    const isItemMatch = isMatch(item, isBelowQueryMatch);
    if (!isItemMatch && !hasMatchBelow(item, isBelowQueryMatch)) return;
    const children = childrenOf(item);
    const featuresBelow = listFeaturesBelow(item);
    const isExpanded = children.length > 0 && (isSearch || expandedIds.has(item.id));
    const marksBelow = isExpanded ? undefined : countMarks(featuresBelow);
    rows.push({
      feature: item,
      level,
      featureCountBelow: featuresBelow.length,
      isExpanded,
      isContext: !isItemMatch,
      ...(marksBelow && { marksBelow }),
    });
    if (!isExpanded) return;
    for (const child of children) addRow(child, level + 1, isQueryMatch(item, isBelowQueryMatch));
  };
  for (const item of childrenByParentId.get(undefined) ?? []) addRow(item, 1, false);
  return rows;
}

/** The feature has the mark. */
export function hasFeatureMark(feature: Pick<FeatureListItem, 'change' | 'editedFiles'>, mark: FeatureMark): boolean {
  return mark === 'edited' ? feature.editedFiles !== undefined : feature.change === mark;
}

/** The number of the features with each mark. Absent when no feature has a mark. */
export function countMarks(
  features: readonly Pick<FeatureListItem, 'change' | 'editedFiles'>[],
): MarksBelow | undefined {
  const marks: MarksBelow = {
    new: features.filter((feature) => hasFeatureMark(feature, 'new')).length,
    changed: features.filter((feature) => hasFeatureMark(feature, 'changed')).length,
    edited: features.filter((feature) => hasFeatureMark(feature, 'edited')).length,
  };
  return marks.new + marks.changed + marks.edited > 0 ? marks : undefined;
}

/** The ids of the features above a feature, from its parent to the top. */
export function findAncestorIds(items: readonly FeatureListItem[], featureId: string): string[] {
  const parentById = new Map(items.map((item) => [item.id, item.parent]));
  const ancestorIds: string[] = [];
  for (let id = parentById.get(featureId); id !== undefined && !ancestorIds.includes(id); id = parentById.get(id)) {
    ancestorIds.push(id);
  }
  return ancestorIds;
}

/** The features of the list by the id of their parent, in the order of the list. A feature whose
 * parent is not in the list is at the top (the key `undefined`). */
export function groupChildren(items: readonly FeatureListItem[]): Map<string | undefined, FeatureListItem[]> {
  const ids = new Set(items.map((item) => item.id));
  const childrenByParentId = new Map<string | undefined, FeatureListItem[]>();
  for (const item of items) {
    const parentId = item.parent !== undefined && ids.has(item.parent) ? item.parent : undefined;
    childrenByParentId.set(parentId, [...(childrenByParentId.get(parentId) ?? []), item]);
  }
  return childrenByParentId;
}

/** The features that have features below them: «Expand all» opens them. */
export function listFeatureGroups(features: readonly FeatureListItem[]): Set<string> {
  const childrenById = groupChildren(features);
  return new Set(
    features.filter((feature) => (childrenById.get(feature.id) ?? []).length > 0).map((feature) => feature.id),
  );
}

/** The ids of the features above each feature that `isOpenedFor` selects. */
export function findGroupsAbove(
  features: readonly FeatureListItem[],
  isOpenedFor: (feature: FeatureListItem) => boolean,
): Set<string> {
  const parentById = new Map(features.map((feature) => [feature.id, feature.parent]));
  const ids = new Set<string>();
  for (const feature of features.filter(isOpenedFor)) {
    for (let id = parentById.get(feature.id); id !== undefined && !ids.has(id); id = parentById.get(id)) {
      ids.add(id);
    }
  }
  return ids;
}
