export const toLinkedUrl = (reference: string | undefined, baseUrl: string): string | undefined => {
  const url = reference === undefined ? null : URL.parse(reference, baseUrl);
  if (url?.protocol === "http:") url.protocol = "https:";
  if (url?.protocol !== "https:") return undefined;
  url.hash = "";
  return url.href;
};
