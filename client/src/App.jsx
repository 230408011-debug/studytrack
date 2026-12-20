import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createCourse,
  createTask,
  deleteCourse,
  deleteTask,
  fetchCourses,
  fetchCurrentUser,
  fetchTasks,
  getAuthToken,
  importBackup,
  loginUser,
  logoutUser,
  registerUser,
  saveUserNotes,
  setAuthToken,
  toggleTaskCompleted,
  updateCourse,
  updateTask,
} from './api.js';
import AuthPanel from './components/AuthPanel.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import CourseList from './components/CourseList.jsx';
import FilterBar from './components/FilterBar.jsx';
import Navigation from './components/Navigation.jsx';
import SavePanel from './components/SavePanel.jsx';
import ShortcutsModal from './components/ShortcutsModal.jsx';
import StudyTimer from './components/StudyTimer.jsx';
import SummaryCard from './components/SummaryCard.jsx';
import TaskForm from './components/TaskForm.jsx';
import TaskList from './components/TaskList.jsx';
import { getTodayLocalDate, isTaskOverdue } from './utils/dates.js';

// Dynamic SPA root component:
// Fetches live courses, tasks, and user profile from the Express API via useEffect + fetch,
// derives dashboard counts/filters dynamically with useMemo, and relies on React JSX
// auto-escaping (no dangerouslySetInnerHTML) to prevent XSS.
export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('studytrack_theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });

  const [activeView, setActiveView] = useState('dashboard');
  const [courses, setCourses] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('All');
  const [sortBy, setSortBy] = useState('dueDateAsc');

  const [taskForm, setTaskForm] = useState({
    open: false,
    mode: 'add',
    task: null,
  });

  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [busyTaskId, setBusyTaskId] = useState(null);
  const [busyCourseId, setBusyCourseId] = useState(null);

  const todayLocal = getTodayLocalDate();

  const clearSessionState = useCallback(() => {
    setAuthToken('');
    setUser(null);
    setCourses([]);
    setTasks([]);
    setActiveView('dashboard');
    setFeedback(null);
    setLoadError('');
    setConfirmState(null);
    setTaskForm({ open: false, mode: 'add', task: null });
  }, []);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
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
        if (err && err.status === 401) {
          clearSessionState();
          return;
        }
        setLoadError(
          (err && err.message) ||
            'Unable to load courses and tasks from the server.'
        );
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [clearSessionState]
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('studytrack_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    async function restoreSession() {
      const token = getAuthToken();
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const res = await fetchCurrentUser();
        setUser(res.user);
      } catch {
        setAuthToken('');
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    }
    restoreSession();
  }, []);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, loadData]);

  async function handleLogin(payload) {
    const res = await loginUser(payload);
    setAuthToken(res.token);
    setUser(res.user);
  }

  async function handleRegister(payload) {
    const res = await registerUser(payload);
    setAuthToken(res.token);
    setUser(res.user);
  }

  async function handleLogout() {
    try {
      await logoutUser();
    } catch {
      // Clear local session even if server logout fails
    }
    clearSessionState();
  }

  async function handleSaveNotes(nextNotes) {
    setFeedback(null);
    const res = await saveUserNotes(nextNotes);
    setUser(res.user);
    showSuccess('Study notes saved to SQLite.');
  }

  async function handleImportBackup(payload) {
    setFeedback(null);
    const res = await importBackup(payload);
    setUser(res.user);
    await loadData({ silent: true });
    showSuccess(
      `Backup imported: ${res.importedCourses} course(s) and ${res.importedTasks} task(s) added.`
    );
  }

  useEffect(() => {
    if (!user) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (confirmState && !confirmBusy) {
          setConfirmState(null);
        } else if (taskForm.open) {
          closeTaskForm();
        }
        return;
      }

      const tag = event.target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (event.key === '1') {
        setActiveView('dashboard');
      } else if (event.key === '2') {
        setActiveView('courses');
      } else if (event.key === '3') {
        setActiveView('tasks');
      } else if (event.key === '4') {
        setActiveView('save');
      } else if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        openAddTaskForm();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user, shortcutsOpen, confirmState, confirmBusy, taskForm.open]);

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
    const priorityRank = { High: 3, Normal: 2, Low: 1 };

    return tasks
      .filter((task) => {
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
      })
      .sort((a, b) => {
        if (sortBy === 'dueDateDesc') {
          return b.dueDate.localeCompare(a.dueDate) || b.id - a.id;
        }
        if (sortBy === 'priorityDesc') {
          return (
            (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0) ||
            a.dueDate.localeCompare(b.dueDate)
          );
        }
        if (sortBy === 'titleAsc') {
          return a.title.localeCompare(b.title);
        }
        return a.dueDate.localeCompare(b.dueDate) || a.id - b.id;
      });
  }, [tasks, search, courseFilter, stateFilter, sortBy, todayLocal]);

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
    setSortBy('dueDateAsc');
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

  if (authChecking) {
    return (
      <div className="auth-page">
        <div className="loading-state" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPanel onLogin={handleLogin} onRegister={handleRegister} />;
  }

  const hasActiveFilters =
    search.trim() !== '' || courseFilter !== 'all' || stateFilter !== 'All';

  return (
    <div className="app-shell">
      <Navigation
        activeView={activeView}
        user={user}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onLogout={handleLogout}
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

                <section className="panel progress-panel" aria-label="Overall progress">
                  <div className="progress-header">
                    <span className="progress-title">Overall Completion</span>
                    <span className="progress-percent">
                      {dashboardStats.total > 0
                        ? `${Math.round((dashboardStats.completed / dashboardStats.total) * 100)}%`
                        : '0%'}{' '}
                      ({dashboardStats.completed}/{dashboardStats.total} done)
                    </span>
                  </div>
                  <div
                    className="progress-track progress-track-lg"
                    role="progressbar"
                    aria-valuenow={
                      dashboardStats.total > 0
                        ? Math.round(
                            (dashboardStats.completed / dashboardStats.total) *
                              100
                          )
                        : 0
                    }
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="progress-fill"
                      style={{
                        width: `${
                          dashboardStats.total > 0
                            ? Math.round(
                                (dashboardStats.completed /
                                  dashboardStats.total) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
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

                <StudyTimer tasks={tasks} />
              </div>
            )}

            {activeView === 'courses' && (
              <CourseList
                courses={courses}
                tasks={tasks}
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
                  sortBy={sortBy}
                  onSortByChange={setSortBy}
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

            {activeView === 'save' && (
              <SavePanel
                user={user}
                courses={courses}
                tasks={tasks}
                onSaveNotes={handleSaveNotes}
                onImportBackup={handleImportBackup}
              />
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
      {shortcutsOpen && (
        <ShortcutsModal onClose={() => setShortcutsOpen(false)} />
      )}
    </div>
  );
}
