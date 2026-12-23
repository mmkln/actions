export function drawArrow(context, geometry, size) {
  const { end, lastControl } = geometry;
  const angle = Math.atan2(end.y - lastControl.y, end.x - lastControl.x);
  context.beginPath();
  context.moveTo(end.x, end.y);
  context.lineTo(
    end.x - Math.cos(angle - Math.PI / 6) * size,
    end.y - Math.sin(angle - Math.PI / 6) * size,
  );
  context.lineTo(
    end.x - Math.cos(angle + Math.PI / 6) * size,
    end.y - Math.sin(angle + Math.PI / 6) * size,
  );
  context.closePath();
  context.fill();
}

export function traceWire(context, geometry) {
  const { start, firstControl, firstMidControl, midpoint, secondMidControl, lastControl, end } = geometry;
  context.moveTo(start.x, start.y);
  context.bezierCurveTo(firstControl.x, firstControl.y, firstMidControl.x, firstMidControl.y, midpoint.x, midpoint.y);
  context.bezierCurveTo(secondMidControl.x, secondMidControl.y, lastControl.x, lastControl.y, end.x, end.y);
}

export function strokeWire(context, geometry) {
  context.beginPath();
  traceWire(context, geometry);
  context.stroke();
}
