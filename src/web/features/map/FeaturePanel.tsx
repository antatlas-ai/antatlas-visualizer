import { type FeatureItem, featureLabel } from '../../lib/features.ts';

interface Props {
  item: FeatureItem;
  /** The modules that the feature touches (see `modulesOf`). */
  modules: readonly string[];
}

// The panel of the selected feature, in the corner of the map: its name, what it does, the number of
// the modules that it touches, and the node at its top. A feature without a description tells the
// command that writes one. A click on the number shows the list of the modules.
export function FeaturePanel({ item, modules }: Props) {
  return (
    <section className="feature-panel" aria-label="The selected feature" aria-live="polite">
      <h2 className="feature-panel__name">{featureLabel(item)}</h2>
      {item.description ? (
        <p className="feature-panel__description">{item.description}</p>
      ) : (
        <p className="feature-panel__description feature-panel__description--none">
          No description. Run <code>antatlas-viz name</code> to write one.
        </p>
      )}
      <details className="feature-panel__modules">
        <summary>
          {modules.length} {modules.length === 1 ? 'module' : 'modules'}
        </summary>
        <ul>
          {modules.map((file) => (
            <li key={file}>{file}</li>
          ))}
        </ul>
      </details>
      {/* The name of a file node is its path. */}
      <p className="feature-panel__node">{item.node === item.where ? item.where : `${item.node} · ${item.where}`}</p>
    </section>
  );
}
