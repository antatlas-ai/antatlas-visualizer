import { readMap } from '../shared/map-contract.ts';
import { FeaturePanel } from './FeaturePanel.tsx';
import { findEditedFeatures } from './find-edited-features.ts';
import { findMapDifference } from './find-map-difference.ts';
import { findOpenedNodes } from './find-opened-nodes.ts';

// Three calls `find*` in three files: in a map of the page alone, the engine guesses three features.
export function App() {
  const map = readMap('{"name":"page"}');
  const notes = [findOpenedNodes(map), findEditedFeatures(map), findMapDifference(map)];
  return <FeaturePanel name={map.name} notes={notes} />;
}
