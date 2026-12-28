export const normalizeName = (name: string): string =>
  name.normalize("NFKC").toLowerCase().replaceAll(/\s/gu, "");
