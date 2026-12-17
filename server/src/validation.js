export const VALID_PRIORITIES = ['Low', 'Normal', 'High'];

export function parsePositiveIntId(raw) {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) {
    return raw;
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return null;
}

export function isValidDateString(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return false;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeCompleted(value) {
  if (value === undefined) {
    return { valid: true, value: 0 };
  }
  if (value === 0 || value === false) {
    return { valid: true, value: 0 };
  }
  if (value === 1 || value === true) {
    return { valid: true, value: 1 };
  }
  return { valid: false, value: null };
}

export function validateCourseInput(body) {
  const errors = {};
  const payload = body && typeof body === 'object' ? body : {};

  const code = typeof payload.code === 'string' ? payload.code.trim() : '';
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';

  if (!code) {
    errors.code = 'Course code is required.';
  } else if (code.length > 30) {
    errors.code = 'Course code must be 30 characters or fewer.';
  }

  if (!title) {
    errors.title = 'Course title is required.';
  } else if (title.length > 150) {
    errors.title = 'Course title must be 150 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { code, title },
  };
}

export function validateTaskInput(body) {
  const errors = {};
  const payload = body && typeof body === 'object' ? body : {};

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const courseId = parsePositiveIntId(payload.courseId);
  const dueDate = typeof payload.dueDate === 'string' ? payload.dueDate.trim() : '';
  const priority = typeof payload.priority === 'string' ? payload.priority.trim() : '';
  const description =
    payload.description === undefined || payload.description === null
      ? ''
      : typeof payload.description === 'string'
        ? payload.description.trim()
        : null;
  const completedResult = normalizeCompleted(payload.completed);

  if (!title) {
    errors.title = 'Task title is required.';
  } else if (title.length > 200) {
    errors.title = 'Task title must be 200 characters or fewer.';
  }

  if (!courseId) {
    errors.courseId = 'Please select a course.';
  }

  if (!dueDate) {
    errors.dueDate = 'Due date is required.';
  } else if (!isValidDateString(dueDate)) {
    errors.dueDate = 'Due date must be a valid date in YYYY-MM-DD format.';
  }

  if (!priority) {
    errors.priority = 'Priority is required.';
  } else if (!VALID_PRIORITIES.includes(priority)) {
    errors.priority = 'Priority must be Low, Normal, or High.';
  }

  if (description === null) {
    errors.description = 'Description must be text.';
  } else if (description.length > 2000) {
    errors.description = 'Description must be 2000 characters or fewer.';
  }

  if (!completedResult.valid) {
    errors.completed = 'Completed must be 0 or 1.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      courseId,
      dueDate,
      priority,
      description: description ?? '',
      completed: completedResult.value ?? 0,
    },
  };
}
