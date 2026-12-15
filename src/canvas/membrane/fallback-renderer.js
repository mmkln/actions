import { materials } from './materials.js';

// Use the geometry layer: a canvas with a WebGL context cannot switch to 2D.
export function drawFallback(context, nodes, light, emphasis) {
  for (const node of nodes) {
    const { x, y, width, height, pathData, appearance } = node;
    const path = new Path2D(pathData);
    const color = materials[appearance.material][light ? 'light' : 'dark'];
    context.save();
    context.translate(x, y);
    const rim = context.createLinearGradient(0, 0, width, height);
    for (const [t, c] of [[0, '#fff'], [.16, color], [.48, color + '77'], [.8, color], [1, '#fff']]) {
      rim.addColorStop(t, c);
    }
    context.fillStyle = light ? '#f8fbff' : '#060916';
    context.fill(path);
    context.fillStyle = color + (light ? '1e' : '10');
    context.fill(path);
    context.clip(path);
    context.strokeStyle = rim;
    for (const [size, alpha] of [[54, .05], [28, .10], [14, .16], [7, .31], [3, 1]]) {
      context.lineWidth = size;
      context.globalAlpha = alpha * (.45 + .55 * emphasis(node.id));
      context.stroke(path);
    }
    context.restore();
  }
}
