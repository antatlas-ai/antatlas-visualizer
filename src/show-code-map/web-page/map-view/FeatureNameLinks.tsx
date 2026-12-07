interface Props {
  features: { id: string; name: string }[];
  /** True for a feature that the map of the page has: a click on it selects it. */
  isFeatureOnMap: (featureId: string) => boolean;
  /** A click on a feature selects it on the map. */
  onFeatureSelect: (featureId: string) => void;
}

/** The names of the features of a card: a feature of the map of the page is a link that selects it on the map. */
export function FeatureNameLinks({ features, isFeatureOnMap, onFeatureSelect }: Props) {
  return features.map((feature, index) => (
    <span key={feature.id}>
      {index > 0 && ', '}
      {isFeatureOnMap(feature.id) ? (
        <button
          type="button"
          className="feature-changes-view__link"
          onClick={() => onFeatureSelect(feature.id)}
          title="Select it on the map"
        >
          {feature.name}
        </button>
      ) : (
        <span title="This feature is not on the map of the page now">{feature.name}</span>
      )}
    </span>
  ));
}
