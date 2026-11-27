const TOKEN_KEY = 'lecturelens_token';
const USER_KEY = 'lecturelens_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredAuth(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the Python Flask backend (http://127.0.0.1:5000). Start the Flask server in backend/app.py to use live database and AI features.',
      0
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
  } else {
    const text = await response.text().catch(() => '');
    if (response.status >= 500 && !data) {
      throw new ApiError(
        'Python Flask backend is unreachable on port 5000. Run "python app.py" inside backend/ to enable API endpoints.',
        response.status
      );
    }
    data = { message: text };
  }

  if (!response.ok) {
    const message =
      (data && (data.error || data.msg || data.message)) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export function uploadLectureWithProgress(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/lectures/upload');
    const token = getStoredToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else if (xhr.status >= 502 && !data) {
        reject(
          new ApiError(
            'Unable to reach the Python Flask backend on port 5000. Ensure "python app.py" is running in backend/.',
            xhr.status
          )
        );
      } else {
        reject(
          new ApiError(
            (data && (data.error || data.msg || data.message)) ||
              `Upload failed with status ${xhr.status}`,
            xhr.status,
            data
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          'Network error while uploading lecture. Verify the Python Flask backend is running on port 5000.',
          0
        )
      );
    };

    xhr.send(formData);
  });
}

export const api = {
  health: () => request('/health'),

  // Auth
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getProfile: () => request('/auth/profile'),
  updateProfile: (payload) =>
    request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/auth/password', { method: 'PUT', body: JSON.stringify(payload) }),

  // Lectures
  listLectures: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const query = qs.toString();
    return request(`/lectures${query ? `?${query}` : ''}`);
  },
  getLecture: (id) => request(`/lectures/${id}`),
  deleteLecture: (id) => request(`/lectures/${id}`, { method: 'DELETE' }),
  processLecture: (id) => request(`/lectures/${id}/process`, { method: 'POST' }),
  getTranscript: (id) => request(`/lectures/${id}/transcript`),
  updateTranscript: (id, payload) =>
    request(`/lectures/${id}/transcript`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  summarizeLecture: (id) =>
    request(`/lectures/${id}/summarize`, { method: 'POST' }),

  // Notes
  listNotes: () => request('/notes'),
  getLectureNotes: (lectureId) => request(`/lectures/${lectureId}/notes`),
  generateNotes: (lectureId) =>
    request(`/lectures/${lectureId}/notes/generate`, { method: 'POST' }),
  updateNote: (noteId, payload) =>
    request(`/notes/${noteId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Quizzes
  listQuizzes: () => request('/quizzes'),
  listLectureQuizzes: (lectureId) => request(`/lectures/${lectureId}/quizzes`),
  generateQuiz: (lectureId, payload) =>
    request(`/lectures/${lectureId}/quiz/generate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getQuiz: (quizId) => request(`/quizzes/${quizId}`),
  submitQuiz: (quizId, answers) =>
    request(`/quizzes/${quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),
  listQuizResults: () => request('/quiz-results'),

  // Chat
  getChatHistory: (lectureId) => request(`/lectures/${lectureId}/chat-history`),
  askLectureAi: (lectureId, question) =>
    request(`/lectures/${lectureId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  clearChatHistory: (lectureId) =>
    request(`/lectures/${lectureId}/chat-history`, { method: 'DELETE' }),

  // Analytics
  getAnalytics: () => request('/analytics'),
};
