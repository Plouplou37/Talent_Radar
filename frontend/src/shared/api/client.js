import axios from 'axios';

// The API is called on the frontend's own origin, at /api: the Vite proxy
// forwards it in development (vite.config.js), nginx in Docker.
export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Who is looking (`viewer=`), on every request that does not say it: the API
// decides from it what may be read. Set by the viewer entity.
let viewer = null;

/** The role sent to the API from now on. */
export const setApiViewer = role => {
  viewer = role;
};

api.interceptors.request.use(config => {
  if (viewer && config.params?.viewer === undefined) {
    config.params = { viewer, ...config.params };
  }
  return config;
});

/** The message to show for a failed request: the API's own, when it gave one. */
export const errorMessage = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map(item => item.msg).join(', ');
  if (error?.code === 'ERR_NETWORK') return 'The server cannot be reached.';
  return fallback || error?.message || 'Something went wrong';
};

/** The config of a request that carries a file (FormData). */
export const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };
