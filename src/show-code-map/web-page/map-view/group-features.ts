import { type FeatureListItem, filterFeatures } from './list-features.ts';

/** The number of the marked features below a collapsed group. */
export interface MarksBelow {
  new: number;
  changed: number;
  edited: number;
}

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
 * The visible lines of the feature list, as a tree by `parent` (S27). Without a query, a group is
 * open only when `expandedIds` has it. With a query, each group is open: the list shows each match,
 * all of the features below a match, and the groups above a match as context.
 */
export function groupFeatures(
  items: readonly FeatureListItem[],
  query: string,
  expandedIds: ReadonlySet<string>,
): FeatureRow[] {
  const childrenByParentId = groupChildren(items);
  const childrenOf = (item: FeatureListItem): FeatureListItem[] => childrenByParentId.get(item.id) ?? [];
  const isSearch = query.trim() !== '';
  const matchedIds = new Set(filterFeatures(items, query).map((item) => item.id));
  const hasMatchBelow = (item: FeatureListItem): boolean =>
    childrenOf(item).some((child) => matchedIds.has(child.id) || hasMatchBelow(child));
  const listFeaturesBelow = (item: FeatureListItem): FeatureListItem[] =>
    childrenOf(item).flatMap((child) => [child, ...listFeaturesBelow(child)]);

  const rows: FeatureRow[] = [];
  const addRow = (item: FeatureListItem, level: number, isBelowMatch: boolean): void => {
    const isMatch = isBelowMatch || matchedIds.has(item.id);
    if (!isMatch && !hasMatchBelow(item)) return;
    const children = childrenOf(item);
    const featuresBelow = listFeaturesBelow(item);
    const isExpanded = children.length > 0 && (isSearch || expandedIds.has(item.id));
    const marksBelow = isExpanded ? undefined : countMarks(featuresBelow);
    rows.push({
      feature: item,
      level,
      featureCountBelow: featuresBelow.length,
      isExpanded,
      isContext: !isMatch,
      ...(marksBelow && { marksBelow }),
    });
    if (!isExpanded) return;
    for (const child of children) addRow(child, level + 1, isMatch);
  };
  for (const item of childrenByParentId.get(undefined) ?? []) addRow(item, 1, false);
  return rows;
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
function groupChildren(items: readonly FeatureListItem[]): Map<string | undefined, FeatureListItem[]> {
  const ids = new Set(items.map((item) => item.id));
  const childrenByParentId = new Map<string | undefined, FeatureListItem[]>();
  for (const item of items) {
    const parentId = item.parent !== undefined && ids.has(item.parent) ? item.parent : undefined;
    childrenByParentId.set(parentId, [...(childrenByParentId.get(parentId) ?? []), item]);
  }
  return childrenByParentId;
}

function countMarks(features: readonly FeatureListItem[]): MarksBelow | undefined {
  const marks: MarksBelow = {
    new: features.filter((feature) => feature.change === 'new').length,
    changed: features.filter((feature) => feature.change === 'changed').length,
    edited: features.filter((feature) => feature.editedFiles !== undefined).length,
  };
  return marks.new + marks.changed + marks.edited > 0 ? marks : undefined;
}
