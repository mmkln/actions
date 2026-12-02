export function shouldShowCanvasEmptyState({
  canvas,
  error,
  structured,
}) {
  return (
    Boolean(canvas)
    && !error
    && !structured
    && (canvas.items?.length ?? 0) === 0
  );
}
