import { useEffect, useRef, useState } from 'react';

function formatSavedTime(iso) {
  if (!iso) return 'Not saved yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return date.toLocaleString();
}

export default function SavePanel({
  user,
  courses,
  tasks,
  onSaveNotes,
  onImportBackup,
}) {
  const [notes, setNotes] = useState(user.notes || '');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    setNotes(user.notes || '');
  }, [user.notes]);

  const hasUnsavedChanges = notes !== (user.notes || '');

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSaveNotes(notes);
    } catch (err) {
      setError((err && err.message) || 'Could not save notes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function handleExportJson() {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      account: {
        name: user.name,
        email: user.email,
      },
      notes: user.notes || '',
      courses,
      tasks,
    };

    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studytrack-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileSelect(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;

    setImportError('');
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportBackup(parsed);
    } catch (err) {
      setImportError(
        err instanceof SyntaxError
          ? 'Selected file is not valid JSON.'
          : (err && err.message) || 'Could not import backup file.'
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="save-panel-view">
      <section className="panel" aria-labelledby="save-notes-heading">
        <div className="panel-header">
          <div>
            <h1 id="save-notes-heading" className="section-title">
              Save Panel — Study Notes
            </h1>
            <p className="section-subtitle">
              Notes are stored in SQLite under your account and persist across
              restarts.
            </p>
          </div>
          <span
            className={`badge ${
              hasUnsavedChanges
                ? 'badge-priority-normal'
                : 'badge-state-completed'
            }`}
          >
            {hasUnsavedChanges ? 'Unsaved changes' : 'Saved'}
          </span>
        </div>

        <form onSubmit={handleSave}>
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="study-notes-input">Personal study plan &amp; notes</label>
            <textarea
              id="study-notes-input"
              rows={7}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (error) setError('');
              }}
              placeholder="Write exam dates, weekly study goals, or reminders to save to your account..."
              disabled={saving}
            />
          </div>

          <div className="form-footer">
            <p className="form-hint">
              Last saved: <strong>{formatSavedTime(user.notesUpdatedAt)}</strong>
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={saving || !hasUnsavedChanges}
                onClick={() => setNotes(user.notes || '')}
              >
                Revert
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save notes'}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="panel" aria-labelledby="save-backup-heading">
        <div className="panel-header">
          <div>
            <h2 id="save-backup-heading">Saved Account Data &amp; Backup</h2>
            <p className="section-subtitle">
              Signed in as <strong>{user.name}</strong> ({user.email})
            </p>
          </div>
          <div className="form-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={handleFileSelect}
              aria-label="Import StudyTrack JSON backup"
            />
            <button
              type="button"
              className="btn btn-ghost"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              {importing ? 'Importing...' : 'Import Backup (.json)'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleExportJson}
            >
              Download Backup (.json)
            </button>
          </div>
        </div>

        {importError && (
          <div className="alert alert-error" role="alert">
            {importError}
          </div>
        )}

        <div className="save-stats-grid">
          <div className="save-stat-box">
            <span className="summary-label">Saved Courses</span>
            <span className="summary-value">{courses.length}</span>
          </div>
          <div className="save-stat-box">
            <span className="summary-label">Saved Tasks</span>
            <span className="summary-value">{tasks.length}</span>
          </div>
          <div className="save-stat-box">
            <span className="summary-label">Notes Length</span>
            <span className="summary-value">{(user.notes || '').length} chars</span>
          </div>
        </div>
      </section>
    </div>
  );
}
