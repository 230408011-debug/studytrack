import { useEffect, useState } from 'react';
import {
  addDaysToLocalDate,
  getTodayLocalDate,
  isValidDateString,
} from '../utils/dates.js';

const PRIORITIES = ['Low', 'Normal', 'High'];

function buildInitialValues(task, courses) {
  if (task) {
    return {
      title: task.title || '',
      courseId: task.courseId ? String(task.courseId) : '',
      dueDate: task.dueDate || '',
      priority: task.priority || 'Normal',
      description: task.description || '',
    };
  }
  return {
    title: '',
    courseId: courses.length === 1 ? String(courses[0].id) : '',
    dueDate: getTodayLocalDate(),
    priority: 'Normal',
    description: '',
  };
}

function validateValues(values) {
  const errors = {};
  if (!values.title.trim()) {
    errors.title = 'Task title is required.';
  } else if (values.title.trim().length > 200) {
    errors.title = 'Task title must be 200 characters or fewer.';
  }

  if (!values.courseId) {
    errors.courseId = 'Please select a course.';
  }

  if (!values.dueDate.trim()) {
    errors.dueDate = 'Due date is required.';
  } else if (!isValidDateString(values.dueDate.trim())) {
    errors.dueDate = 'Please enter a valid date (YYYY-MM-DD).';
  }

  if (!PRIORITIES.includes(values.priority)) {
    errors.priority = 'Please choose Low, Normal, or High.';
  }

  if (values.description.trim().length > 2000) {
    errors.description = 'Description must be 2000 characters or fewer.';
  }

  return errors;
}

export default function TaskForm({
  mode,
  initialTask,
  courses,
  onSubmit,
  onCancel,
  onGoToCourses,
}) {
  const [values, setValues] = useState(() =>
    buildInitialValues(initialTask, courses)
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setValues(buildInitialValues(initialTask, courses));
    setFieldErrors({});
    setFormError('');
  }, [initialTask, mode, courses]);

  function handleChange(field, nextValue) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) {
      setFormError('');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateValues(values);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    try {
      await onSubmit({
        title: values.title.trim(),
        courseId: Number.parseInt(values.courseId, 10),
        dueDate: values.dueDate.trim(),
        priority: values.priority,
        description: values.description.trim(),
        ...(initialTask ? { completed: initialTask.completed } : {}),
      });
    } catch (err) {
      // Keep typed values intact on failed save
      if (err && err.fields) {
        setFieldErrors(err.fields);
      }
      setFormError(
        (err && err.message) || 'Could not save the task. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isEdit = mode === 'edit';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-heading"
    >
      <div className="modal-card task-form-card">
        <div className="modal-header">
          <h2 id="task-form-heading">{isEdit ? 'Edit Task' : 'Add Task'}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close task form"
          >
            Close
          </button>
        </div>

        {courses.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">Add a course before creating tasks.</p>
            <p className="empty-description">
              Every task must belong to an existing course.
            </p>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={onGoToCourses}
              >
                Go to Courses
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onCancel}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className="alert alert-error" role="alert">
                {formError}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="task-title">
                Title <span className="required-mark">*</span>
              </label>
              <input
                id="task-title"
                type="text"
                value={values.title}
                onChange={(e) => handleChange('title', e.target.value)}
                placeholder="e.g. Prepare final project proposal"
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={
                  fieldErrors.title ? 'task-title-error' : undefined
                }
                disabled={submitting}
                autoFocus
              />
              {fieldErrors.title && (
                <p id="task-title-error" className="field-error" role="alert">
                  {fieldErrors.title}
                </p>
              )}
            </div>

            <div className="form-grid-three">
              <div className="form-field">
                <label htmlFor="task-course">
                  Course <span className="required-mark">*</span>
                </label>
                <select
                  id="task-course"
                  value={values.courseId}
                  onChange={(e) => handleChange('courseId', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.courseId)}
                  aria-describedby={
                    fieldErrors.courseId ? 'task-course-error' : undefined
                  }
                  disabled={submitting}
                >
                  <option value="">Select a course...</option>
                  {courses.map((course) => (
                    <option key={course.id} value={String(course.id)}>
                      {course.code} — {course.title}
                    </option>
                  ))}
                </select>
                {fieldErrors.courseId && (
                  <p
                    id="task-course-error"
                    className="field-error"
                    role="alert"
                  >
                    {fieldErrors.courseId}
                  </p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="task-due-date">
                  Due date <span className="required-mark">*</span>
                </label>
                <input
                  id="task-due-date"
                  type="date"
                  value={values.dueDate}
                  onChange={(e) => handleChange('dueDate', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.dueDate)}
                  aria-describedby={
                    fieldErrors.dueDate ? 'task-due-date-error' : undefined
                  }
                  disabled={submitting}
                />
                <div className="date-presets" aria-label="Quick due date presets">
                  <button
                    type="button"
                    className="preset-chip"
                    disabled={submitting}
                    onClick={() => handleChange('dueDate', addDaysToLocalDate(0))}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className="preset-chip"
                    disabled={submitting}
                    onClick={() => handleChange('dueDate', addDaysToLocalDate(1))}
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    className="preset-chip"
                    disabled={submitting}
                    onClick={() => handleChange('dueDate', addDaysToLocalDate(3))}
                  >
                    +3 days
                  </button>
                  <button
                    type="button"
                    className="preset-chip"
                    disabled={submitting}
                    onClick={() => handleChange('dueDate', addDaysToLocalDate(7))}
                  >
                    +1 week
                  </button>
                </div>
                {fieldErrors.dueDate && (
                  <p
                    id="task-due-date-error"
                    className="field-error"
                    role="alert"
                  >
                    {fieldErrors.dueDate}
                  </p>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="task-priority">
                  Priority <span className="required-mark">*</span>
                </label>
                <select
                  id="task-priority"
                  value={values.priority}
                  onChange={(e) => handleChange('priority', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.priority)}
                  aria-describedby={
                    fieldErrors.priority ? 'task-priority-error' : undefined
                  }
                  disabled={submitting}
                >
                  {PRIORITIES.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
                {fieldErrors.priority && (
                  <p
                    id="task-priority-error"
                    className="field-error"
                    role="alert"
                  >
                    {fieldErrors.priority}
                  </p>
                )}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="task-description">Description (optional)</label>
              <textarea
                id="task-description"
                rows={3}
                value={values.description}
                onChange={(e) => handleChange('description', e.target.value)}
                placeholder="Write notes or deliverables for this task..."
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={
                  fieldErrors.description
                    ? 'task-description-error'
                    : undefined
                }
                disabled={submitting}
              />
              {fieldErrors.description && (
                <p
                  id="task-description-error"
                  className="field-error"
                  role="alert"
                >
                  {fieldErrors.description}
                </p>
              )}
            </div>

            <div className="form-footer">
              <p className="form-hint">
                <span className="required-mark">*</span> Required fields.
              </p>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={onCancel}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
