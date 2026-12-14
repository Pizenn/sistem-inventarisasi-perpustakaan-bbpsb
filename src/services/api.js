import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Otomatis sisipkan token ke setiap request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Tangani jika token tidak valid / expired
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      const isLoginPage = window.location.pathname === '/login';

      // Jangan redirect jika error berasal dari form login itu sendiri atau user sudah di /login
      if (!isLoginRequest && !isLoginPage) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('activeSession');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
