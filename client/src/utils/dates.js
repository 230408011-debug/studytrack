const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToLocalDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

// Proposal overdue rule: an unfinished task is overdue only if dueDate < today's local date.
// Tasks due today (dueDate === todayLocal) are NOT overdue; completed tasks are never overdue.
export function isTaskOverdue(task, todayLocal = getTodayLocalDate()) {
  if (!task || task.completed) {
    return false;
  }
  return Boolean(task.dueDate) && task.dueDate < todayLocal;
}

export function getTaskState(task, todayLocal = getTodayLocalDate()) {
  if (task.completed) {
    return 'Completed';
  }
  if (isTaskOverdue(task, todayLocal)) {
    return 'Overdue';
  }
  return 'Pending';
}

export function formatDisplayDate(dateStr) {
  if (!isValidDateString(dateStr)) {
    return dateStr || '—';
  }
  const [year, month, day] = dateStr.split('-').map((part) => Number.parseInt(part, 10));
  return `${day} ${MONTHS[month - 1]} ${year}`;
}
