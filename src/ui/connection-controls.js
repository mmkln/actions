const sides = ['top', 'right', 'bottom', 'left'];

export function connectionHandlesView() {
  return sides.map(side => `
    <button class="connection-handle" type="button" data-connection-handle="${side}"
      aria-label="Connect from ${side}" title="Drag to connect once · Click to connect several"></button>
  `).join('');
}

export function connectionToolbarView() {
  return `
    <div class="link-session" data-link-session role="group" aria-label="Створення зв’язків" hidden>
      <button type="button" data-link-source title="Показати вихідну картку">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12 Q9 12 12 8 T19 4 M5 12 Q9 12 12 16 T19 20" fill="none" stroke="currentColor" stroke-width="2.5"/>
          <circle cx="5" cy="12" r="3.5"/><circle cx="19" cy="4" r="3.5"/><circle cx="19" cy="20" r="3.5"/>
        </svg>
        <span data-link-name></span>
      </button>
      <span class="link-session__status" role="status">Під’єднано: <strong data-link-count></strong></span>
      <button type="button" data-link-done>Готово</button>
    </div>
  `;
}
