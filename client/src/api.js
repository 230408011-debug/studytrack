// Session token is stored in browser localStorage and attached as "Authorization: Bearer <token>".
// Note: In a production deployment over HTTPS, HttpOnly + Secure + SameSite cookies are preferred
// to protect tokens from potential XSS access.
const TOKEN_KEY = 'studytrack_token';

export class ApiError extends Error {
  constructor(message, { status = 0, fields = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

// Central Fetch wrapper used by all GET / POST / PUT / DELETE API calls (visible in DevTools Network tab).
async function request(url, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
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

export function registerUser(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentUser() {
  return request('/api/auth/me');
}

export function logoutUser() {
  return request('/api/auth/logout', {
    method: 'POST',
  });
}

export function saveUserNotes(notes) {
  return request('/api/auth/notes', {
    method: 'PUT',
    body: JSON.stringify({ notes }),
  });
}

export function importBackup(payload) {
  return request('/api/auth/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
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
