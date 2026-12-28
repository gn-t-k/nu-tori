export const parseDomain = (text: string): string | undefined => {
  const host = URL.parse(`https://${text.trim()}`)?.hostname.replace(/\.$/u, "");
  return host !== undefined && dottedName.test(host) ? host : undefined;
};

const dottedName = /^[^.]+(?:\.[^.]+)+$/u;
