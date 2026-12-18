const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'courses', label: 'Courses' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'save', label: 'Save Panel' },
];

export default function Navigation({
  activeView,
  onSelectView,
  user,
  onLogout,
  theme,
  onToggleTheme,
  onOpenShortcuts,
}) {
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

        {user && (
          <div className="user-bar">
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={onOpenShortcuts}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              ?
            </button>
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <span className="user-name" title={user.email}>
              {user.name}
            </span>
            <button
              type="button"
              className="btn btn-small btn-ghost"
              onClick={onLogout}
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
