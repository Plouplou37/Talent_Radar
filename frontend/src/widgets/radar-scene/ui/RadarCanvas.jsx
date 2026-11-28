import { useEffect, useRef, useState } from 'react';
import { createRadarScene } from '../lib/radarScene';
import './radar-scene.css';

const supportsWebGL = () => {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    // Hand the probe's context back at once: browsers cap live contexts.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
};

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * The canvas of the radar and its whole life: three.js is loaded on demand,
 * the first time the container has a size (never while it is hidden, as on
 * phones); the loop runs only while the canvas is on screen and the tab is
 * visible; everything is released on unmount. Renders nothing without WebGL.
 */
const RadarCanvas = ({ className = '' }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [state, setState] = useState('idle'); // idle | ready | failed

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    let cancelled = false;
    let loading = false;
    let radar = null;
    let frameId = 0;
    let last = 0;
    let onScreen = false;
    const cleanups = [];
    const reduced = prefersReducedMotion();

    const shouldRun = () => radar && !reduced && onScreen && !document.hidden;

    const loop = now => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      radar.frame(dt);
      frameId = requestAnimationFrame(loop);
    };
    const update = () => {
      if (shouldRun() && !frameId) {
        last = 0;
        frameId = requestAnimationFrame(loop);
      } else if (!shouldRun() && frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    };

    const fail = () => {
      cancelAnimationFrame(frameId);
      frameId = 0;
      const gone = radar;
      radar = null;
      gone?.dispose();
      if (!cancelled) setState('failed');
    };

    const start = () => {
      loading = true;
      if (!supportsWebGL()) {
        fail();
        return;
      }
      import('../lib/three')
        .then(THREE => {
          if (cancelled) return;
          radar = createRadarScene(THREE, {
            canvas,
            compact: window.innerWidth < 1024,
          });
          radar.resize(container.clientWidth, container.clientHeight);
          radar.frame(0);
          setState('ready');
          update();
        })
        .catch(fail);
    };

    const onResize = () => {
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height) return;
      if (!radar) {
        if (!loading) start();
        return;
      }
      radar.resize(width, height);
      if (!frameId) radar.frame(0);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);
    cleanups.push(() => resizeObserver.disconnect());

    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    intersection.observe(container);
    cleanups.push(() => intersection.disconnect());

    document.addEventListener('visibilitychange', update);
    cleanups.push(() => document.removeEventListener('visibilitychange', update));

    const onLost = event => {
      event.preventDefault();
      fail();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    cleanups.push(() => canvas.removeEventListener('webglcontextlost', onLost));

    if (!reduced) {
      const onPointer = event => {
        radar?.setPointer(
          (event.clientX / window.innerWidth) * 2 - 1,
          (event.clientY / window.innerHeight) * 2 - 1
        );
      };
      window.addEventListener('pointermove', onPointer, { passive: true });
      cleanups.push(() => window.removeEventListener('pointermove', onPointer));
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      frameId = 0;
      for (const cleanup of cleanups) cleanup();
      radar?.dispose();
      radar = null;
    };
  }, []);

  if (state === 'failed') return null;

  return (
    <div ref={containerRef} aria-hidden="true" className={`radar-scene ${className}`}>
      <canvas
        ref={canvasRef}
        className={`radar-scene__canvas ${state === 'ready' ? 'is-ready' : ''}`}
      />
    </div>
  );
};

export default RadarCanvas;
