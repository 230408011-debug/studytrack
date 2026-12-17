import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createCourse,
  createTask,
  deleteCourse,
  deleteTask,
  fetchCourses,
  fetchTasks,
  toggleTaskCompleted,
  updateCourse,
  updateTask,
} from './api.js';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import CourseList from './components/CourseList.jsx';
import FilterBar from './components/FilterBar.jsx';
import Navigation from './components/Navigation.jsx';
import SummaryCard from './components/SummaryCard.jsx';
import TaskForm from './components/TaskForm.jsx';
import TaskList from './components/TaskList.jsx';
import { getTodayLocalDate, isTaskOverdue } from './utils/dates.js';

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [courses, setCourses] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Filters for Tasks view
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('All');

  // Shared Add / Edit Task modal state
  const [taskForm, setTaskForm] = useState({
    open: false,
    mode: 'add',
    task: null,
  });

  // Confirmation modal state
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Per-row busy indicators
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [busyCourseId, setBusyCourseId] = useState(null);

  const todayLocal = getTodayLocalDate();

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setLoadError('');
    try {
      const [coursesData, tasksData] = await Promise.all([
        fetchCourses(),
        fetchTasks(),
      ]);
      setCourses(coursesData);
      setTasks(tasksData);
    } catch (err) {
      setLoadError(
        (err && err.message) ||
          'Unable to load courses and tasks from the server.'
      );
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const courseById = useMemo(() => {
    const map = new Map();
    for (const course of courses) {
      map.set(course.id, course);
    }
    return map;
  }, [courses]);

  const dashboardStats = useMemo(() => {
    let pending = 0;
    let completed = 0;
    let overdue = 0;

    for (const task of tasks) {
      if (task.completed) {
        completed += 1;
      } else {
        pending += 1;
        if (isTaskOverdue(task, todayLocal)) {
          overdue += 1;
        }
      }
    }

    return {
      total: tasks.length,
      pending,
      completed,
      overdue,
    };
  }, [tasks, todayLocal]);

  const nextTasks = useMemo(() => {
    return tasks
      .filter((task) => !task.completed)
      .sort((a, b) => {
        if (a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        return a.id - b.id;
      })
      .slice(0, 5);
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return tasks.filter((task) => {
      if (
        normalizedSearch &&
        !task.title.toLowerCase().includes(normalizedSearch)
      ) {
        return false;
      }

      if (courseFilter !== 'all' && String(task.courseId) !== courseFilter) {
        return false;
      }

      if (stateFilter === 'Pending' && task.completed) {
        return false;
      }

      if (stateFilter === 'Completed' && !task.completed) {
        return false;
      }

      if (stateFilter === 'Overdue' && !isTaskOverdue(task, todayLocal)) {
        return false;
      }

      return true;
    });
  }, [tasks, search, courseFilter, stateFilter, todayLocal]);

  function showSuccess(text) {
    setFeedback({ type: 'success', text });
  }

  function showError(text) {
    setFeedback({ type: 'error', text });
  }

  function openAddTaskForm() {
    setFeedback(null);
    setTaskForm({ open: true, mode: 'add', task: null });
  }

  function openEditTaskForm(task) {
    setFeedback(null);
    setTaskForm({ open: true, mode: 'edit', task });
  }

  function closeTaskForm() {
    setTaskForm({ open: false, mode: 'add', task: null });
  }

  function jumpToTasksWithState(nextState) {
    setStateFilter(nextState);
    setActiveView('tasks');
  }

  function resetFilters() {
    setSearch('');
    setCourseFilter('all');
    setStateFilter('All');
  }

  async function handleCreateCourse(payload) {
    setFeedback(null);
    const created = await createCourse(payload);
    await loadData({ silent: true });
    showSuccess(`Course "${created.code} — ${created.title}" added.`);
  }

  async function handleUpdateCourse(id, payload) {
    setFeedback(null);
    const updated = await updateCourse(id, payload);
    await loadData({ silent: true });
    showSuccess(`Course "${updated.code} — ${updated.title}" updated.`);
  }

  function requestDeleteCourse(course) {
    setFeedback(null);
    setConfirmState({
      type: 'course',
      record: course,
      title: 'Delete Course',
      message: `Are you sure you want to delete "${course.code} — ${course.title}"?`,
      confirmLabel: 'Delete course',
    });
  }

  async function handleSaveTask(payload) {
    setFeedback(null);
    if (taskForm.mode === 'edit' && taskForm.task) {
      const updated = await updateTask(taskForm.task.id, payload);
      await loadData({ silent: true });
      closeTaskForm();
      showSuccess(`Task "${updated.title}" updated.`);
    } else {
      const created = await createTask(payload);
      await loadData({ silent: true });
      closeTaskForm();
      showSuccess(`Task "${created.title}" added.`);
    }
  }

  async function handleToggleTaskComplete(task) {
    setFeedback(null);
    setBusyTaskId(task.id);
    try {
      const updated = await toggleTaskCompleted(task);
      await loadData({ silent: true });
      showSuccess(
        updated.completed
          ? `Task "${updated.title}" marked complete.`
          : `Task "${updated.title}" reopened.`
      );
    } catch (err) {
      showError(
        (err && err.message) || 'Could not update the task status.'
      );
    } finally {
      setBusyTaskId(null);
    }
  }

  function requestDeleteTask(task) {
    setFeedback(null);
    setConfirmState({
      type: 'task',
      record: task,
      title: 'Delete Task',
      message: `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
      confirmLabel: 'Delete task',
    });
  }

  async function handleConfirmDelete() {
    if (!confirmState) return;
    setConfirmBusy(true);
    setFeedback(null);

    try {
      if (confirmState.type === 'task') {
        const task = confirmState.record;
        setBusyTaskId(task.id);
        await deleteTask(task.id);
        await loadData({ silent: true });
        setConfirmState(null);
        showSuccess(`Task "${task.title}" deleted.`);
      } else if (confirmState.type === 'course') {
        const course = confirmState.record;
        setBusyCourseId(course.id);
        await deleteCourse(course.id);
        if (courseFilter === String(course.id)) {
          setCourseFilter('all');
        }
        await loadData({ silent: true });
        setConfirmState(null);
        showSuccess(`Course "${course.code}" deleted.`);
      }
    } catch (err) {
      setConfirmState(null);
      showError((err && err.message) || 'Could not complete deletion.');
    } finally {
      setConfirmBusy(false);
      setBusyTaskId(null);
      setBusyCourseId(null);
    }
  }

  const hasActiveFilters =
    search.trim() !== '' || courseFilter !== 'all' || stateFilter !== 'All';

  return (
    <div className="app-shell">
      <Navigation
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          setFeedback(null);
        }}
      />

      <main className="container main-content">
        {feedback && (
          <div
            className={`alert ${
              feedback.type === 'success' ? 'alert-success' : 'alert-error'
            }`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              className="alert-close"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Loading your courses and tasks...</p>
          </div>
        ) : loadError ? (
          <div className="panel error-panel" role="alert">
            <h2>Could not load data</h2>
            <p>{loadError}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => loadData()}
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {activeView === 'dashboard' && (
              <div className="dashboard-view">
                <section aria-label="Task summary">
                  <div className="summary-grid">
                    <SummaryCard
                      label="Total"
                      count={dashboardStats.total}
                      tone="neutral"
                      onClick={() => jumpToTasksWithState('All')}
                    />
                    <SummaryCard
                      label="Pending"
                      count={dashboardStats.pending}
                      tone="pending"
                      onClick={() => jumpToTasksWithState('Pending')}
                    />
                    <SummaryCard
                      label="Completed"
                      count={dashboardStats.completed}
                      tone="completed"
                      onClick={() => jumpToTasksWithState('Completed')}
                    />
                    <SummaryCard
                      label="Overdue"
                      count={dashboardStats.overdue}
                      tone="overdue"
                      onClick={() => jumpToTasksWithState('Overdue')}
                    />
                  </div>
                </section>

                <section className="panel" aria-labelledby="next-tasks-heading">
                  <div className="panel-header">
                    <div>
                      <h1 id="next-tasks-heading" className="section-title">
                        Next tasks
                      </h1>
                      <p className="section-subtitle">
                        Up to five unfinished tasks ordered by due date.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={openAddTaskForm}
                    >
                      + Add task
                    </button>
                  </div>

                  <TaskList
                    tasks={nextTasks}
                    courseById={courseById}
                    todayLocal={todayLocal}
                    variant="compact"
                    busyTaskId={busyTaskId}
                    emptyTitle={
                      courses.length === 0
                        ? 'No courses or tasks yet.'
                        : tasks.length === 0
                          ? 'No tasks added yet.'
                          : 'All caught up!'
                    }
                    emptyDescription={
                      courses.length === 0
                        ? 'Start by adding a course in the Courses view, then create your first task.'
                        : tasks.length === 0
                          ? 'Click "+ Add task" above to create your first assignment or deadline.'
                          : 'You have no unfinished tasks remaining.'
                    }
                    onToggleComplete={handleToggleTaskComplete}
                    onEdit={openEditTaskForm}
                    onDelete={requestDeleteTask}
                  />
                </section>
              </div>
            )}

            {activeView === 'courses' && (
              <CourseList
                courses={courses}
                busyCourseId={busyCourseId}
                onCreateCourse={handleCreateCourse}
                onUpdateCourse={handleUpdateCourse}
                onDeleteCourse={requestDeleteCourse}
              />
            )}

            {activeView === 'tasks' && (
              <div className="tasks-view">
                <FilterBar
                  search={search}
                  onSearchChange={setSearch}
                  courseFilter={courseFilter}
                  onCourseFilterChange={setCourseFilter}
                  stateFilter={stateFilter}
                  onStateFilterChange={setStateFilter}
                  courses={courses}
                  onAddTask={openAddTaskForm}
                  onResetFilters={resetFilters}
                />

                <section className="panel" aria-labelledby="tasks-list-heading">
                  <div className="panel-header">
                    <h1 id="tasks-list-heading" className="section-title">
                      Tasks ({filteredTasks.length})
                    </h1>
                    <p className="section-subtitle">
                      Status labels (Pending, Completed, Overdue) appear beside
                      each task.
                    </p>
                  </div>

                  <TaskList
                    tasks={filteredTasks}
                    courseById={courseById}
                    todayLocal={todayLocal}
                    variant="full"
                    busyTaskId={busyTaskId}
                    emptyTitle={
                      hasActiveFilters
                        ? 'No tasks match your current search or filters.'
                        : 'No tasks added yet.'
                    }
                    emptyDescription={
                      hasActiveFilters
                        ? 'Try clearing or adjusting your search text, course, or state filter.'
                        : courses.length === 0
                          ? 'Add a course first, then click "+ Add task" to track your deadlines.'
                          : 'Click "+ Add task" to create your first task.'
                    }
                    onToggleComplete={handleToggleTaskComplete}
                    onEdit={openEditTaskForm}
                    onDelete={requestDeleteTask}
                  />
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {taskForm.open && (
        <TaskForm
          mode={taskForm.mode}
          initialTask={taskForm.task}
          courses={courses}
          onSubmit={handleSaveTask}
          onCancel={closeTaskForm}
          onGoToCourses={() => {
            closeTaskForm();
            setActiveView('courses');
          }}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          busy={confirmBusy}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            if (!confirmBusy) {
              setConfirmState(null);
            }
          }}
        />
      )}
    </div>
  );
}
