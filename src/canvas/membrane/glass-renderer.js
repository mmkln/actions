import vertex from './material.vert.glsl?raw';
import fragment from './material.frag.glsl?raw';
import { materials } from './materials.js';

function link(gl) {
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw Error(gl.getShaderInfoLog(shader));
      }
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
}

// No independent animation loop or copy of canvas positions.
export function createGlassRenderer(canvas, invalidate) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, stencil: false,
  });
  if (!gl) return null;
  let program, u;
  function setup() {
    try {
      program = link(gl);
      gl.useProgram(program);
      u = {};
      for (const key of ['center', 'axes', 'light', 'count', 'tint', 'alt', 'dye', 'zoom', 'radius', 'level', 'daylight', 'ticketCut']) {
        u[key] = gl.getUniformLocation(program, key);
      }
      u.vertices = gl.getUniformLocation(program, 'vertices[0]');
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } catch (error) {
      console.warn('Using 2D glass:', error);
      program = null;
    }
  }
  setup();
  function lost(event) {
    event.preventDefault();
    program = null;
    invalidate();
  }
  function restored() {
    setup();
    invalidate();
  }
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  let ratio = 1;
  return {
    resize(width, height, dpr) {
      ratio = Math.min(dpr, 2, Math.sqrt(3800000 / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
    },
    draw(nodes, camera, light, emphasis) {
      if (!program || gl.isContextLost()) return false;
      const { width, height } = canvas;
      const z = camera.scale * ratio;
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.zoom, z);
      gl.uniform1i(u.daylight, light ? 1 : 0);
      gl.uniform2f(u.light, 0, 0);
      gl.enable(gl.SCISSOR_TEST);
      for (const node of nodes) {
        const { rx, ry, vertices, radius, appearance } = node;
        const x = (camera.x + (node.x + rx) * camera.scale) * ratio;
        const y = height - (camera.y + (node.y + ry) * camera.scale) * ratio;
        const dx = Math.ceil((rx + 23) * z), dy = Math.ceil((ry + 23) * z);
        if (x + dx < 0 || x - dx > width || y + dy < 0 || y - dy > height) continue;
        gl.scissor(Math.floor(x - dx), Math.floor(y - dy), 2 * dx + 1, 2 * dy + 1);
        gl.uniform2f(u.center, x, y);
        gl.uniform2f(u.axes, rx, ry);
        gl.uniform2f(u.ticketCut, node.ticket?.notchX ?? 0, node.ticket?.notchRadius ?? 0);
        gl.uniform1i(u.count, vertices.length / 2);
        const material = materials[appearance.material];
        gl.uniform3fv(u.tint, material.tint);
        gl.uniform3fv(u.alt, material.alt);
        gl.uniform3fv(u.dye, material.dye);
        gl.uniform1f(u.radius, radius);
        if (vertices.length) gl.uniform2fv(u.vertices, vertices);
        gl.uniform1f(u.level, emphasis(node.id));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      return true;
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      if (program) gl.deleteProgram(program);
    },
  };
}
