// The public entrance of the feature that removes the marks of the reviewed features from the stored
// map (S21). The update of the map gives the marks; the user removes them on the page. The server
// does not import this feature: the entry point gives its function to the server.

export { type FeatureReview, type FeatureReviewResult, markFeatureReviewed } from './mark-feature-reviewed.ts';
