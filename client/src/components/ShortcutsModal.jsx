const SHORTCUTS = [
  { key: '1', action: 'Open Dashboard' },
  { key: '2', action: 'Open Courses' },
  { key: '3', action: 'Open Tasks' },
  { key: '4', action: 'Open Save Panel' },
  { key: 'N', action: 'Add a new task' },
  { key: '?', action: 'Show or hide keyboard shortcuts' },
  { key: 'Esc', action: 'Close open dialog or form' },
];

export default function ShortcutsModal({ onClose }) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-heading"
    >
      <div className="modal-card confirm-card">
        <div className="modal-header">
          <h2 id="shortcuts-heading">Keyboard Shortcuts</h2>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <ul className="shortcuts-list">
          {SHORTCUTS.map((item) => (
            <li key={item.key} className="shortcut-row">
              <kbd className="kbd">{item.key}</kbd>
              <span>{item.action}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
