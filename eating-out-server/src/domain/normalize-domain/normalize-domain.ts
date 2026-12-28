export const normalizeDomain = (domain: string): string =>
  URL.parse(`https://${domain.trim()}`)?.hostname.replace(/\.$/u, "") ?? domain;
