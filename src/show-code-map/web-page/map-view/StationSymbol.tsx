import type { MetroStationData } from './layout-metro-map.ts';

interface Props {
  data: MetroStationData;
  /** The x of the symbol on its line, from the left of the box. */
  x: number;
}

/** The symbol of a station on its line: a circle, the number of a line, or the capsule of an interchange. */
export function StationSymbol({ data, x }: Props) {
  const change = data.feature?.change;
  return (
    <span className={`metro-symbol${change ? ` metro-symbol--${change}` : ''}`} style={{ left: x }}>
      {data.kind === 'head' && data.line}
      {data.kind === 'interchange' && <span className="metro-symbol__dot" />}
      {data.kind === 'interchange' && data.isExpanded && (
        <span className="metro-symbol__dot metro-symbol__dot--branch" />
      )}
    </span>
  );
}
