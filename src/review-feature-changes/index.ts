// The public entrance of the feature that removes the marks of the reviewed features from the stored
// map (S21). The update of the map gives the marks; the user removes them on the page: one feature,
// or all of the features at a time (S33). The server does not import this feature: the entry point
// gives its functions to the server.

export {
  type AllFeaturesReview,
  type FeatureReview,
  type FeatureReviewResult,
  markAllFeaturesReviewed,
  markFeatureReviewed,
  type ReviewedMap,
} from './mark-feature-reviewed.ts';
