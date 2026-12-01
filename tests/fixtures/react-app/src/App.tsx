import { Footer } from './Footer.tsx';
import { Header } from './Header.tsx';
import { TaskList } from './TaskList.tsx';
import { saveTask } from './tasks.ts';

export function App() {
  return (
    <div>
      <Header title="Tasks" />
      <TaskList onTaskSave={saveTask} />
      <Footer>
        <span>Done</span>
      </Footer>
    </div>
  );
}
