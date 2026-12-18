function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function center(rectangle) {
  return {
    x: rectangle.x + rectangle.width / 2,
    y: rectangle.y + rectangle.height / 2,
  };
}

function signedRoundedRectangleDistance(x, y, rectangle, padding, radius) {
  const rectangleCenter = center(rectangle);
  const halfWidth = rectangle.width / 2 + padding;
  const halfHeight = rectangle.height / 2 + padding;
  const cornerRadius = Math.min(radius, halfWidth, halfHeight);
  const qx = Math.abs(x - rectangleCenter.x) - (halfWidth - cornerRadius);
  const qy = Math.abs(y - rectangleCenter.y) - (halfHeight - cornerRadius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
    + Math.min(Math.max(qx, qy), 0)
    - cornerRadius;
}

function interpolateEdge(a, b, valueA, valueB) {
  const denominator = valueA - valueB;
  const ratio = Math.abs(denominator) < 1e-6 ? 0.5 : valueA / denominator;
  return {
    x: a.x + (b.x - a.x) * ratio,
    y: a.y + (b.y - a.y) * ratio,
  };
}

function marchingSegments(values, columns, rows, originX, originY, step) {
  const segments = [];
  const value = (x, y) => values[y * columns + x];

  for (let gridY = 0; gridY < rows - 1; gridY += 1) {
    for (let gridX = 0; gridX < columns - 1; gridX += 1) {
      const value0 = value(gridX, gridY);
      const value1 = value(gridX + 1, gridY);
      const value2 = value(gridX + 1, gridY + 1);
      const value3 = value(gridX, gridY + 1);
      const state = (value0 < 0 ? 1 : 0)
        | (value1 < 0 ? 2 : 0)
        | (value2 < 0 ? 4 : 0)
        | (value3 < 0 ? 8 : 0);
      if (state === 0 || state === 15) continue;

      const x = originX + gridX * step;
      const y = originY + gridY * step;
      const point0 = { x, y };
      const point1 = { x: x + step, y };
      const point2 = { x: x + step, y: y + step };
      const point3 = { x, y: y + step };
      const edges = {
        top: interpolateEdge(point0, point1, value0, value1),
        right: interpolateEdge(point1, point2, value1, value2),
        bottom: interpolateEdge(point3, point2, value3, value2),
        left: interpolateEdge(point0, point3, value0, value3),
      };
      const add = (first, second) => {
        segments.push([edges[first], edges[second]]);
      };
      const centerValue = (value0 + value1 + value2 + value3) / 4;

      switch (state) {
        case 1: add('left', 'top'); break;
        case 2: add('top', 'right'); break;
        case 3: add('left', 'right'); break;
        case 4: add('right', 'bottom'); break;
        case 5:
          if (centerValue < 0) {
            add('top', 'right');
            add('bottom', 'left');
          } else {
            add('left', 'top');
            add('right', 'bottom');
          }
          break;
        case 6: add('top', 'bottom'); break;
        case 7: add('left', 'bottom'); break;
        case 8: add('bottom', 'left'); break;
        case 9: add('top', 'bottom'); break;
        case 10:
          if (centerValue < 0) {
            add('left', 'top');
            add('right', 'bottom');
          } else {
            add('top', 'right');
            add('bottom', 'left');
          }
          break;
        case 11: add('right', 'bottom'); break;
        case 12: add('left', 'right'); break;
        case 13: add('top', 'right'); break;
        case 14: add('left', 'top'); break;
        default: break;
      }
    }
  }

  return segments;
}

function stitchSegments(segments) {
  const pointKey = (point) => (
    `${Math.round(point.x * 1000)},${Math.round(point.y * 1000)}`
  );
  const incident = new Map();
  segments.forEach((segment, index) => {
    segment.forEach((point) => {
      const key = pointKey(point);
      if (!incident.has(key)) incident.set(key, []);
      incident.get(key).push(index);
    });
  });

  const used = new Set();
  const loops = [];
  for (let index = 0; index < segments.length; index += 1) {
    if (used.has(index)) continue;
    used.add(index);
    const loop = [segments[index][0], segments[index][1]];
    const startKey = pointKey(loop[0]);
    let current = loop[1];

    for (let guard = 0; guard < segments.length + 4; guard += 1) {
      if (pointKey(current) === startKey) break;
      const candidates = incident.get(pointKey(current)) ?? [];
      const nextIndex = candidates.find((candidate) => !used.has(candidate));
      if (nextIndex == null) break;
      used.add(nextIndex);
      const [a, b] = segments[nextIndex];
      current = pointKey(a) === pointKey(current) ? b : a;
      loop.push(current);
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

function polygonArea(points) {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const first = points[index];
    const second = points[(index + 1) % points.length];
    area += first.x * second.y - second.x * first.y;
  }
  return Math.abs(area / 2);
}

function perpendicularDistance(point, first, last) {
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  if (dx === 0 && dy === 0) {
    return Math.hypot(point.x - first.x, point.y - first.y);
  }
  const ratio = (
    (point.x - first.x) * dx + (point.y - first.y) * dy
  ) / (dx * dx + dy * dy);
  return Math.hypot(
    point.x - (first.x + ratio * dx),
    point.y - (first.y + ratio * dy),
  );
}

function simplifyOpen(points, tolerance) {
  if (points.length <= 2) return points;
  let maximumDistance = 0;
  let splitIndex = 0;
  const first = points[0];
  const last = points.at(-1);
  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = perpendicularDistance(points[index], first, last);
    if (distance > maximumDistance) {
      maximumDistance = distance;
      splitIndex = index;
    }
  }
  if (maximumDistance <= tolerance) return [first, last];
  const left = simplifyOpen(points.slice(0, splitIndex + 1), tolerance);
  const right = simplifyOpen(points.slice(splitIndex), tolerance);
  return left.slice(0, -1).concat(right);
}

function simplifyClosed(points, tolerance) {
  const clean = points.slice(0, -1);
  if (clean.length < 8) return clean;
  const start = clean.reduce(
    (best, point, index) => (point.x < clean[best].x ? index : best),
    0,
  );
  const rotated = clean.slice(start).concat(clean.slice(0, start), [clean[start]]);
  return simplifyOpen(rotated, tolerance).slice(0, -1);
}

function chaikinClosed(points, passes = 2) {
  let result = points.slice();
  for (let pass = 0; pass < passes; pass += 1) {
    const next = [];
    for (let index = 0; index < result.length; index += 1) {
      const current = result[index];
      const following = result[(index + 1) % result.length];
      next.push({
        x: current.x * 0.75 + following.x * 0.25,
        y: current.y * 0.75 + following.y * 0.25,
      });
      next.push({
        x: current.x * 0.25 + following.x * 0.75,
        y: current.y * 0.25 + following.y * 0.75,
      });
    }
    result = next;
  }
  return result;
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (
    let index = 0, previous = polygon.length - 1;
    index < polygon.length;
    previous = index, index += 1
  ) {
    const first = polygon[index];
    const second = polygon[previous];
    const intersects = ((first.y > point.y) !== (second.y > point.y))
      && point.x < (
        (second.x - first.x) * (point.y - first.y)
        / ((second.y - first.y) || 1e-9)
        + first.x
      );
    if (intersects) inside = !inside;
  }
  return inside;
}

function polygonBounds(polygon) {
  return {
    minX: Math.min(...polygon.map(({ x }) => x)),
    minY: Math.min(...polygon.map(({ y }) => y)),
    maxX: Math.max(...polygon.map(({ x }) => x)),
    maxY: Math.max(...polygon.map(({ y }) => y)),
  };
}

function pathData(points) {
  if (!points.length) return '';
  return `M ${points.map(({ x, y }) => `${x} ${y}`).join(' L ')} Z`;
}

function densityLoops(
  members,
  {
    padding = 70,
    falloff = 56,
    threshold = 0.58,
    step = 7,
  } = {},
) {
  const margin = padding + falloff * 3;
  const minimumX = Math.min(...members.map(({ x }) => x)) - margin;
  const minimumY = Math.min(...members.map(({ y }) => y)) - margin;
  const maximumX = Math.max(...members.map(({ x, width }) => x + width)) + margin;
  const maximumY = Math.max(...members.map(({ y, height }) => y + height)) + margin;
  const columns = Math.ceil((maximumX - minimumX) / step) + 1;
  const rows = Math.ceil((maximumY - minimumY) / step) + 1;
  const values = new Float32Array(columns * rows);

  for (let gridY = 0; gridY < rows; gridY += 1) {
    const y = minimumY + gridY * step;
    for (let gridX = 0; gridX < columns; gridX += 1) {
      const x = minimumX + gridX * step;
      let potential = 0;
      members.forEach((member) => {
        const distance = signedRoundedRectangleDistance(
          x,
          y,
          member,
          padding,
          46,
        );
        const normalized = Math.max(0, distance) / falloff;
        potential += Math.exp(-(normalized * normalized));
      });
      values[gridY * columns + gridX] = threshold - potential;
    }
  }

  return stitchSegments(marchingSegments(
    values,
    columns,
    rows,
    minimumX,
    minimumY,
    step,
  )).filter((loop) => (
    members.some((member) => pointInPolygon(center(member), loop))
  ));
}

function topContourYAtX(polygon, x) {
  const intersections = [];

  for (let index = 0; index < polygon.length; index += 1) {
    const first = polygon[index];
    const second = polygon[(index + 1) % polygon.length];
    const crosses = (
      (first.x <= x && second.x >= x)
      || (second.x <= x && first.x >= x)
    );
    if (!crosses || Math.abs(second.x - first.x) < 0.001) continue;

    const ratio = (x - first.x) / (second.x - first.x);
    if (ratio < 0 || ratio > 1) continue;
    intersections.push(first.y + (second.y - first.y) * ratio);
  }

  return intersections.length ? Math.min(...intersections) : null;
}

function labelOverlapsMembers(label, members) {
  const left = label.x - 12;
  const top = label.y - label.height / 2;
  const right = left + label.width + 24;
  const bottom = top + label.height;
  const margin = 10;

  return members.some((member) => (
    left < member.x + member.width + margin
    && right > member.x - margin
    && top < member.y + member.height + margin
    && bottom > member.y - margin
  ));
}

function labelForIsland(title, island, primary, scale) {
  const fontSize = (primary ? 16 : 13) * scale;
  const dotRadius = (primary ? 4 : 3) * scale;
  const width = Math.max(72, title.length * fontSize * 0.57)
    + dotRadius * 2
    + 12;
  const height = (primary ? 34 : 28) * scale;
  const { bounds, polygon, members } = island;

  for (const position of [0.28, 0.5, 0.72]) {
    const minimumCenter = bounds.minX + width / 2 + 18;
    const maximumCenter = bounds.maxX - width / 2 - 18;
    const centerX = maximumCenter >= minimumCenter
      ? clamp(
          bounds.minX + (bounds.maxX - bounds.minX) * position,
          minimumCenter,
          maximumCenter,
        )
      : (bounds.minX + bounds.maxX) / 2;
    const contourY = topContourYAtX(polygon, centerX);
    if (contourY == null) continue;

    const label = {
      x: centerX - width / 2,
      y: contourY,
      width,
      height,
      fontSize,
      dotRadius,
      primary,
    };
    if (!labelOverlapsMembers(label, members)) return label;
  }

  const topPoint = polygon.reduce(
    (best, point) => (point.y < best.y ? point : best),
    polygon[0],
  );

  return {
    x: clamp(
      topPoint.x - width / 2,
      bounds.minX + 16,
      Math.max(bounds.minX + 16, bounds.maxX - width - 16),
    ),
    y: topPoint.y,
    width,
    height,
    fontSize,
    dotRadius,
    primary,
  };
}

export function createContextIsland(members, polygon) {
  return {
    memberIds: members.map(({ id }) => id),
    members,
    polygon,
    pathData: pathData(polygon),
    bounds: polygonBounds(polygon),
    area: polygonArea(polygon),
  };
}

export function buildContextRegion(members) {
  if (!members.length) return [];
  const islands = densityLoops(members)
    .map((loop) => chaikinClosed(simplifyClosed(loop, 2.4), 2))
    .map((polygon) => {
      const islandMembers = members.filter((member) => (
        pointInPolygon(center(member), polygon)
      ));
      if (!islandMembers.length) return null;
      return createContextIsland(islandMembers, polygon);
    })
    .filter(Boolean)
    .sort((first, second) => second.area - first.area);
  return islands;
}

export function attachContextLabels(title, islands, scale = 1) {
  return islands.map((island, index) => ({
    ...island,
    label: labelForIsland(title, island, index === 0, scale),
  }));
}

export function regionContainsPoint(island, point) {
  return pointInPolygon(point, island.polygon);
}
