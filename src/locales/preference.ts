export type Language = 'zh' | 'en';
export const PREFERENCE_KEY = 'portfolio-language';
export const LANGUAGE_CHANGE_EVENT = 'portfolio-language:change';

export function normalizeLanguage(value: unknown): Language | null {
  if (typeof value !== 'string') return null;
  const base = value.trim().toLowerCase().split(/[;_-]/)[0];
  return base === 'zh' || base === 'en' ? base : null;
}

export function negotiateLanguage(
  preferences: string | readonly string[] | null | undefined,
  fallback: Language = 'zh',
): Language {
  const values: readonly string[] = Array.isArray(preferences)
    ? preferences
    : typeof preferences === 'string' ? preferences.split(',') : [];
  const ranked = values.map((value, order) => {
    const [tag, ...parameters] = value.trim().split(';');
    const quality = parameters.find((p) => /^\s*q\s*=/i.test(p));
    const q = quality ? Number(quality.split('=')[1].trim()) : 1;
    return { language: normalizeLanguage(tag), order, q };
  }).filter((p) => p.language && Number.isFinite(p.q) && p.q > 0 && p.q <= 1)
    .sort((a, b) => b.q - a.q || a.order - b.order);
  return ranked[0]?.language ?? fallback;
}

export function resolveLanguage(options: {
  explicit?: unknown;
  remembered?: unknown;
  browser?: string | readonly string[] | null;
  fallback?: Language;
}): Language {
  const explicit = normalizeLanguage(options.explicit);
  if (explicit) return explicit;
  const memories = Array.isArray(options.remembered)
    ? options.remembered : [options.remembered];
  for (const value of memories) {
    const language = normalizeLanguage(value);
    if (language) return language;
  }
  return negotiateLanguage(options.browser, options.fallback ?? 'zh');
}

export function readLanguagePreference(): Language | null {
  if (typeof document === 'undefined') return null;
  const value = document.cookie.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(PREFERENCE_KEY + '='));
  if (value) {
    try {
      const fromCookie = normalizeLanguage(decodeURIComponent(value.slice(PREFERENCE_KEY.length + 1)));
      if (fromCookie) return fromCookie;
    } catch { /* An invalid cookie does not override other preferences. */ }
  }
  try { return normalizeLanguage(localStorage.getItem(PREFERENCE_KEY)); }
  catch { return null; }
}

export function rememberLanguage(language: Language, options: {
  cookieNames?: readonly string[];
  cookieValues?: Partial<Record<Language, string>>;
} = {}): void {
  if (typeof document === 'undefined') return;
  try { localStorage.setItem(PREFERENCE_KEY, language); } catch { /* Cookie remains available. */ }
  for (const name of [PREFERENCE_KEY, ...(options.cookieNames ?? [])]) {
    const value = name === PREFERENCE_KEY ? language : options.cookieValues?.[language] ?? language;
    try {
      document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    } catch { /* Optional storage. */ }
  }
  window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT, { detail: { language, source: 'manual' } }));
}
