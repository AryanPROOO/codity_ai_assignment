import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const projectId = localStorage.getItem('projectId');
  if (projectId) {
    config.headers['x-project-id'] = projectId;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('projectId');
      window.location.href = '/login';
      return Promise.reject(error);
    }
    const serverMsg = error.response?.data?.error;
    const code = error.response?.data?.code;
    const enriched = new Error(serverMsg || error.message);
    (enriched as any).code = code;
    (enriched as any).statusCode = error.response?.status;
    return Promise.reject(enriched);
  }
);
