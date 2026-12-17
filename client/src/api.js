export class ApiError extends Error {
  constructor(message, { status = 0, fields = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the StudyTrack server. Please make sure the server is running and try again.',
      { status: 0 }
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      (data && data.error) || `Request failed with status ${response.status}.`,
      {
        status: response.status,
        fields: (data && data.fields) || null,
      }
    );
  }

  return data;
}

export function fetchCourses() {
  return request('/api/courses');
}

export function createCourse(payload) {
  return request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCourse(id, payload) {
  return request(`/api/courses/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteCourse(id) {
  return request(`/api/courses/${id}`, {
    method: 'DELETE',
  });
}

export function fetchTasks() {
  return request('/api/tasks');
}

export function createTask(payload) {
  return request('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTask(id, payload) {
  return request(`/api/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function toggleTaskCompleted(task) {
  return request(`/api/tasks/${task.id}`, {
    method: 'PUT',
    body: JSON.stringify({ completed: task.completed ? 0 : 1 }),
  });
}

export function deleteTask(id) {
  return request(`/api/tasks/${id}`, {
    method: 'DELETE',
  });
}
