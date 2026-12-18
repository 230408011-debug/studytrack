import { formatDisplayDate, getTaskState } from '../utils/dates.js';

export default function TaskList({
  tasks,
  courseById,
  todayLocal,
  variant = 'full',
  emptyTitle,
  emptyDescription,
  busyTaskId = null,
  onToggleComplete,
  onEdit,
  onDelete,
}) {
  if (tasks.length === 0) {
    return (
      <div className="empty-state" role="status">
        <p className="empty-title">{emptyTitle || 'No tasks found.'}</p>
        {emptyDescription && (
          <p className="empty-description">{emptyDescription}</p>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <ul className="compact-task-list">
        {tasks.map((task) => {
          const course = courseById.get(task.courseId);
          const state = getTaskState(task, todayLocal);
          const isBusy = busyTaskId === task.id;
          return (
            <li key={task.id} className="compact-task-item">
              <div className="compact-task-main">
                <div className="task-title-row">
                  <span className="task-title">{task.title}</span>
                  <span className={`badge badge-state-${state.toLowerCase()}`}>
                    {state}
                  </span>
                  {!task.completed && task.dueDate === todayLocal && (
                    <span className="badge badge-due-today">Due today</span>
                  )}
                </div>
                <div className="compact-task-meta">
                  <span>{course ? course.code : 'Unknown course'}</span>
                  <span aria-hidden="true">|</span>
                  <span>{formatDisplayDate(task.dueDate)}</span>
                  <span aria-hidden="true">|</span>
                  <span
                    className={`badge badge-priority-${task.priority.toLowerCase()}`}
                  >
                    {task.priority}
                  </span>
                </div>
              </div>
              <div className="compact-task-actions">
                <button
                  type="button"
                  className="btn btn-small btn-secondary"
                  disabled={isBusy}
                  onClick={() => onToggleComplete(task)}
                >
                  {isBusy ? 'Saving...' : 'Complete'}
                </button>
                <button
                  type="button"
                  className="btn btn-small btn-ghost"
                  disabled={isBusy}
                  onClick={() => onEdit(task)}
                >
                  Edit
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table tasks-table">
        <thead>
          <tr>
            <th scope="col">Task</th>
            <th scope="col">Course</th>
            <th scope="col">Due date</th>
            <th scope="col">Priority</th>
            <th scope="col" className="actions-col">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const course = courseById.get(task.courseId);
            const state = getTaskState(task, todayLocal);
            const isBusy = busyTaskId === task.id;
            return (
              <tr
                key={task.id}
                className={task.completed ? 'task-row-completed' : undefined}
              >
                <td data-label="Task">
                  <div className="task-cell">
                    <div className="task-title-row">
                      <span className="task-title">{task.title}</span>
                      <span
                        className={`badge badge-state-${state.toLowerCase()}`}
                      >
                        {state}
                      </span>
                      {!task.completed && task.dueDate === todayLocal && (
                        <span className="badge badge-due-today">Due today</span>
                      )}
                    </div>
                    {task.description && (
                      <p className="task-description">{task.description}</p>
                    )}
                  </div>
                </td>
                <td data-label="Course">
                  <span className="course-code-pill">
                    {course ? course.code : 'Unknown'}
                  </span>
                </td>
                <td data-label="Due date">{formatDisplayDate(task.dueDate)}</td>
                <td data-label="Priority">
                  <span
                    className={`badge badge-priority-${task.priority.toLowerCase()}`}
                  >
                    {task.priority}
                  </span>
                </td>
                <td data-label="Actions" className="actions-cell">
                  <div className="action-buttons">
                    <button
                      type="button"
                      className="btn btn-small btn-secondary"
                      disabled={isBusy}
                      onClick={() => onToggleComplete(task)}
                    >
                      {isBusy
                        ? 'Saving...'
                        : task.completed
                          ? 'Reopen'
                          : 'Complete'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-small btn-ghost"
                      disabled={isBusy}
                      onClick={() => onEdit(task)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-small btn-danger-outline"
                      disabled={isBusy}
                      onClick={() => onDelete(task)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
