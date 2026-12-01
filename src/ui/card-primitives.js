export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function cardSkeletonView() {
  return `
    <span class="card-skeleton" aria-hidden="true">
      <span class="card-skeleton__line"></span>
      <span class="card-skeleton__line is-short"></span>
    </span>
  `;
}

export function cardLoadingAttributes(loading) {
  return loading ? ' data-loading="true" aria-busy="true"' : '';
}
