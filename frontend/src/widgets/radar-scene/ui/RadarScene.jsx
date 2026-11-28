import { lazy, Suspense } from 'react';

// The canvas and three.js load apart from the main bundle, after the page. If
// the chunk cannot be fetched, the hero simply goes without the scene.
const RadarCanvas = lazy(() => import('./RadarCanvas').catch(() => ({ default: () => null })));

/**
 * The "talent radar" scene of the home hero: a pitch seen as a radar disc,
 * swept by a beam that makes the players ping. Decorative only: nothing while
 * it loads, nothing without WebGL. Place it with `className`.
 */
export const RadarScene = ({ className }) => (
  <Suspense fallback={null}>
    <RadarCanvas className={className} />
  </Suspense>
);
