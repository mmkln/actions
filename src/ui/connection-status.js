import { icon } from './icons.js';

export function connectionStatusView() {
  return `
    <aside
      class="connection-status"
      role="status"
      aria-live="polite"
      data-connection-status
      hidden
    >
      <span class="connection-status__icon" aria-hidden="true">
        ${icon('warning')}
      </span>
      <strong class="connection-status__title">Can’t connect to Actions</strong>
      <span class="connection-status__copy">Check your connection.</span>
      <button
        class="connection-status__retry"
        type="button"
        data-connection-retry
      >
        Try again
      </button>
      <button
        class="connection-status__close"
        type="button"
        aria-label="Dismiss connection message"
        data-connection-dismiss
      >
        ${icon('close')}
      </button>
    </aside>
  `;
}
