export function guestLandingView() {
  return `
    <section class="guest-landing is-membrane canvas-dot-grid" data-guest-landing hidden aria-labelledby="guest-landing-title">
      <div class="guest-landing__brand">
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path fill="var(--brand-fold)" d="M37 24h24c4 7 3 14-3 20L40 61a11 11 0 0 1-15-16l16-10Z"/>
          <path fill="#713cff" d="M25 19A11 11 0 0 1 40 3l18 17c10 10 5 17-5 18l-22 2 11-5Z"/>
          <path fill="#00d8e6" d="M13 21c6 0 17 4 22 7 4 2 4 6 0 8-7 3-17 6-23 6A10.5 10.5 0 1 1 13 21Z"/>
        </svg>
        Actions
      </div>
      <div class="guest-landing__copy">
        <h1 id="guest-landing-title">Від думки<br><span>до дії.</span></h1>
        <button type="button" class="guest-landing__sign-in" data-guest-sign-in>
          Увійти з Majom ID
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 12h18m-7-7 7 7-7 7"/>
          </svg>
        </button>
        <p data-guest-status role="alert" hidden>Не вдалося увійти. Спробуйте ще раз.</p>
      </div>
      <div class="guest-preview" data-guest-preview inert aria-hidden="true"></div>
    </section>
  `;
}
