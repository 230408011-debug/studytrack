import { useEffect, useState } from 'react';

const MODES = [
  { id: 'focus', label: 'Focus (25m)', seconds: 25 * 60 },
  { id: 'short', label: 'Short Break (5m)', seconds: 5 * 60 },
  { id: 'long', label: 'Long Break (15m)', seconds: 15 * 60 },
];

function formatClock(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function StudyTimer({ tasks = [] }) {
  const [modeId, setModeId] = useState('focus');
  const [secondsLeft, setSecondsLeft] = useState(MODES[0].seconds);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [completedSessions, setCompletedSessions] = useState(() => {
    try {
      return Number.parseInt(
        localStorage.getItem('studytrack_pomodoro_sessions') || '0',
        10
      ) || 0;
    } catch {
      return 0;
    }
  });

  const activeMode = MODES.find((m) => m.id === modeId) || MODES[0];
  const unfinishedTasks = tasks.filter((task) => !task.completed);

  useEffect(() => {
    if (!running) return undefined;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (modeId === 'focus') {
            setCompletedSessions((count) => {
              const next = count + 1;
              try {
                localStorage.setItem(
                  'studytrack_pomodoro_sessions',
                  String(next)
                );
              } catch {
                // Ignore storage errors
              }
              return next;
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [running, modeId]);

  function handleSelectMode(nextId) {
    const nextMode = MODES.find((m) => m.id === nextId) || MODES[0];
    setRunning(false);
    setModeId(nextMode.id);
    setSecondsLeft(nextMode.seconds);
  }

  function handleReset() {
    setRunning(false);
    setSecondsLeft(activeMode.seconds);
  }

  return (
    <section className="panel timer-panel" aria-labelledby="study-timer-heading">
      <div className="panel-header">
        <div>
          <h2 id="study-timer-heading">Focus Study Timer</h2>
          <p className="section-subtitle">
            Pomodoro timer to stay focused on your active assignments.
          </p>
        </div>
        <span className="badge badge-state-pending">
          Sessions completed: {completedSessions}
        </span>
      </div>

      <div className="timer-modes" role="group" aria-label="Timer presets">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            className={`btn btn-small ${
              modeId === mode.id ? 'btn-primary' : 'btn-ghost'
            }`}
            onClick={() => handleSelectMode(mode.id)}
          >
            {mode.label}
          </button>
        ))}
      </div>

      <div className="timer-body">
        <div className="timer-clock" role="timer" aria-live="off">
          {formatClock(secondsLeft)}
        </div>

        <div className="timer-controls">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (secondsLeft === 0) {
                setSecondsLeft(activeMode.seconds);
              }
              setRunning((prev) => !prev);
            }}
          >
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleReset}
          >
            Reset
          </button>
        </div>
      </div>

      {unfinishedTasks.length > 0 && (
        <div className="form-field timer-task-select">
          <label htmlFor="timer-focus-task">Working on</label>
          <select
            id="timer-focus-task"
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
          >
            <option value="">General study session</option>
            {unfinishedTasks.map((task) => (
              <option key={task.id} value={String(task.id)}>
                {task.title}
              </option>
            ))}
          </select>
        </div>
      )}
    </section>
  );
}
