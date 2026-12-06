export class ActionsApiError extends Error {
  constructor(message, { status, payload } = {}) {
    super(message);
    this.name = 'ActionsApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function createApiClient({
  apiBaseUrl,
  authSession,
  fetchImpl = globalThis.fetch,
}) {
  const baseUrl = apiBaseUrl.replace(/\/$/, '');

  async function request(path, options = {}, retryAuthentication = true) {
    const accessToken = await authSession.getAccessToken();
    const response = await fetchImpl(`${baseUrl}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });

    if (response.status === 401 && retryAuthentication) {
      authSession.clear();
      return request(path, options, false);
    }

    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      // Older API routes and reverse proxies can return HTML error pages.
      // Preserve the HTTP status without reflecting an untrusted response body.
      if (response.ok) {
        throw new ActionsApiError('Actions API returned an invalid response.', {
          status: response.status,
        });
      }
    }
    if (!response.ok) {
      throw new ActionsApiError(
        payload?.detail ?? `Actions API request failed (${response.status}).`,
        { status: response.status, payload },
      );
    }
    return payload;
  }

  return Object.freeze({ request });
}
