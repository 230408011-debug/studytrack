const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'courses', label: 'Courses' },
  { id: 'tasks', label: 'Tasks' },
];

export default function Navigation({ activeView, onSelectView }) {
  return (
    <header className="app-header">
      <div className="container header-inner">
        <div className="brand">
          <button
            type="button"
            className="brand-button"
            onClick={() => onSelectView('dashboard')}
          >
            <span className="brand-mark" aria-hidden="true">
              ST
            </span>
            <span className="brand-text">StudyTrack</span>
          </button>
        </div>

        <nav className="main-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-link${isActive ? ' nav-link-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
