export function apiURL(path: string) {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return new URL(path, import.meta.env.VITE_WORKER_ORIGIN ||
    (local ? 'http://127.0.0.1:8787' : location.origin));
}
