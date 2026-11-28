/**
 * The parts of three.js the radar uses. Imported dynamically as a whole
 * (`import('../lib/three')`), it lets the bundler leave the rest of the library
 * out of the chunk, which a dynamic `import('three')` cannot do.
 */
export {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from 'three';
