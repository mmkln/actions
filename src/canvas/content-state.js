export function shouldShowCanvasEmptyState({
  canvas,
  error,
}) {
  return (
    Boolean(canvas)
    && !error
    && (canvas.items?.length ?? 0) === 0
  );
}
