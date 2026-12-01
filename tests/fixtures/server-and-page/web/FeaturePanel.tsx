export function FeaturePanel({ name, notes }: { name: string; notes: string[] }) {
  return (
    <section>
      <h2>{name}</h2>
      <p>{notes.join(', ')}</p>
    </section>
  );
}
