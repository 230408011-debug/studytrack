export default function FilterBar({
  search,
  onSearchChange,
  courseFilter,
  onCourseFilterChange,
  stateFilter,
  onStateFilterChange,
  sortBy,
  onSortByChange,
  courses,
  onAddTask,
  onResetFilters,
}) {
  const hasActiveFilters =
    search.trim() !== '' ||
    courseFilter !== 'all' ||
    stateFilter !== 'All' ||
    sortBy !== 'dueDateAsc';

  return (
    <section className="filter-bar" aria-label="Task search and filters">
      <div className="filter-field filter-search">
        <label htmlFor="task-search">Search title</label>
        <input
          id="task-search"
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by task title..."
        />
      </div>

      <div className="filter-field">
        <label htmlFor="task-course-filter">Course</label>
        <select
          id="task-course-filter"
          value={courseFilter}
          onChange={(e) => onCourseFilterChange(e.target.value)}
        >
          <option value="all">All courses</option>
          {courses.map((course) => (
            <option key={course.id} value={String(course.id)}>
              {course.code} — {course.title}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="task-state-filter">State</label>
        <select
          id="task-state-filter"
          value={stateFilter}
          onChange={(e) => onStateFilterChange(e.target.value)}
        >
          <option value="All">All</option>
          <option value="Pending">Pending</option>
          <option value="Completed">Completed</option>
          <option value="Overdue">Overdue</option>
        </select>
      </div>

      <div className="filter-field">
        <label htmlFor="task-sort-by">Sort by</label>
        <select
          id="task-sort-by"
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value)}
        >
          <option value="dueDateAsc">Due date (soonest)</option>
          <option value="dueDateDesc">Due date (latest)</option>
          <option value="priorityDesc">Priority (high to low)</option>
          <option value="titleAsc">Title (A–Z)</option>
        </select>
      </div>

      <div className="filter-actions">
        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onResetFilters}
          >
            Clear filters
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={onAddTask}>
          + Add task
        </button>
      </div>
    </section>
  );
}
