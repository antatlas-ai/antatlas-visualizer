export function TaskList({ onTaskSave }: { onTaskSave: (name: string) => void }) {
  return (
    <button type="button" onClick={() => onTaskSave('new')}>
      Add
    </button>
  );
}
