// Use the geometry layer: a canvas with a WebGL context cannot switch to 2D.
export function drawFallback(context, nodes, light, emphasis) {
  const colors = light
    ? { coral: '#fa6837', teal: '#04bca9', blue: '#4183ff' }
    : { coral: '#ff513b', teal: '#0be4dc', blue: '#408dff' };
  for (const node of nodes) {
    const { x, y, width, height, pathData, appearance } = node;
    const path = new Path2D(pathData);
    const color = colors[appearance.material];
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
