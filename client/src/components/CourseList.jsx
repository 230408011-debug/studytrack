import { useState } from 'react';

function validateCourseForm(code, title) {
  const errors = {};
  if (!code.trim()) {
    errors.code = 'Course code is required.';
  } else if (code.trim().length > 30) {
    errors.code = 'Course code must be 30 characters or fewer.';
  }
  if (!title.trim()) {
    errors.title = 'Course title is required.';
  } else if (title.trim().length > 150) {
    errors.title = 'Course title must be 150 characters or fewer.';
  }
  return errors;
}

export default function CourseList({
  courses,
  tasks = [],
  busyCourseId = null,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
}) {
  const [editingCourse, setEditingCourse] = useState(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function startEdit(course) {
    setEditingCourse(course);
    setCode(course.code);
    setTitle(course.title);
    setFieldErrors({});
    setFormError('');
  }

  function resetForm() {
    setEditingCourse(null);
    setCode('');
    setTitle('');
    setFieldErrors({});
    setFormError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateCourseForm(code, title);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError('');

    try {
      const payload = { code: code.trim(), title: title.trim() };
      if (editingCourse) {
        await onUpdateCourse(editingCourse.id, payload);
      } else {
        await onCreateCourse(payload);
      }
      resetForm();
    } catch (err) {
      // Keep typed values on failed save
      if (err && err.fields) {
        setFieldErrors(err.fields);
      }
      setFormError(
        (err && err.message) || 'Could not save the course. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="courses-view">
      <section className="panel" aria-labelledby="course-form-heading">
        <div className="panel-header">
          <h2 id="course-form-heading">
            {editingCourse ? `Edit Course (${editingCourse.code})` : 'Add Course'}
          </h2>
          {editingCourse && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={resetForm}
              disabled={submitting}
            >
              Cancel edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          <div className="course-form-grid">
            <div className="form-field">
              <label htmlFor="course-code">
                Course code <span className="required-mark">*</span>
              </label>
              <input
                id="course-code"
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (fieldErrors.code) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.code;
                      return next;
                    });
                  }
                  if (formError) setFormError('');
                }}
                placeholder="e.g. CMP309"
                aria-invalid={Boolean(fieldErrors.code)}
                aria-describedby={
                  fieldErrors.code ? 'course-code-error' : undefined
                }
                disabled={submitting}
              />
              {fieldErrors.code && (
                <p id="course-code-error" className="field-error" role="alert">
                  {fieldErrors.code}
                </p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="course-title">
                Course title <span className="required-mark">*</span>
              </label>
              <input
                id="course-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (fieldErrors.title) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.title;
                      return next;
                    });
                  }
                  if (formError) setFormError('');
                }}
                placeholder="e.g. Web Programming"
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={
                  fieldErrors.title ? 'course-title-error' : undefined
                }
                disabled={submitting}
              />
              {fieldErrors.title && (
                <p id="course-title-error" className="field-error" role="alert">
                  {fieldErrors.title}
                </p>
              )}
            </div>
          </div>

          <div className="form-footer">
            <p className="form-hint">
              <span className="required-mark">*</span> Required fields.
            </p>
            <div className="form-actions">
              {editingCourse && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={resetForm}
                  disabled={submitting}
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? 'Saving...'
                  : editingCourse
                    ? 'Save changes'
                    : 'Add course'}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="panel" aria-labelledby="course-list-heading">
        <div className="panel-header">
          <h2 id="course-list-heading">Your Courses ({courses.length})</h2>
        </div>

        {courses.length === 0 ? (
          <div className="empty-state" role="status">
            <p className="empty-title">No courses added yet.</p>
            <p className="empty-description">
              Add your first course above, then start tracking its tasks.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Title</th>
                  <th scope="col">Progress</th>
                  <th scope="col" className="actions-col">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course) => {
                  const isBusy = busyCourseId === course.id;
                  const courseTasks = tasks.filter(
                    (task) => task.courseId === course.id
                  );
                  const taskCount = Number(
                    course.taskCount ?? courseTasks.length
                  );
                  const completedCount = courseTasks.filter((task) =>
                    Boolean(task.completed)
                  ).length;
                  const percent =
                    taskCount > 0
                      ? Math.round((completedCount / taskCount) * 100)
                      : 0;
                  return (
                    <tr key={course.id}>
                      <td data-label="Code">
                        <span className="course-code-pill">{course.code}</span>
                      </td>
                      <td data-label="Title">{course.title}</td>
                      <td data-label="Progress">
                        <div className="course-progress-cell">
                          <span className="task-count-text">
                            {completedCount}/{taskCount}{' '}
                            {taskCount === 1 ? 'task' : 'tasks'} ({percent}%)
                          </span>
                          <div
                            className="progress-track"
                            role="progressbar"
                            aria-valuenow={percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${course.code} completion progress`}
                          >
                            <div
                              className="progress-fill"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td data-label="Actions" className="actions-cell">
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn btn-small btn-ghost"
                            disabled={isBusy}
                            onClick={() => startEdit(course)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-small btn-danger-outline"
                            disabled={isBusy}
                            onClick={() => onDeleteCourse(course)}
                            title={
                              taskCount > 0
                                ? 'Remove all tasks in this course before deleting it'
                                : 'Delete course'
                            }
                          >
                            {isBusy ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
