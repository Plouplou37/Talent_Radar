// The app's own Vite config, with a cache of its own, so this recording copy
// (port 5373) never touches the dependency cache of the main dev server.
// Run from frontend/:  VITE_API_PROXY=http://localhost:8200 npx vite --config ../launch-video/scripts/vite.video.config.mjs --port 5373 --strictPort --bypass-lock
import base from '../../frontend/vite.config.js';

export default async env => {
  const config = typeof base === 'function' ? await base(env) : base;
  return { ...config, cacheDir: 'node_modules/.vite-video' };
};
