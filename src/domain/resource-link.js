// Resource metadata is untrusted. Never turn arbitrary schemes into navigation.
export function resourceLink(value) {
  if (!value || typeof value.url !== 'string') return null;
  try {
    const url = new URL(value.url);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return {
      url: url.href,
      domain: url.hostname.replace(/^www\./, ''),
      title: typeof value.title === 'string' ? value.title.trim() : '',
    };
  } catch {
    return null;
  }
}
