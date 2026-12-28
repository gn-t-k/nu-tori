export type Domain = string & { readonly __brand: "Domain" };

export const parseDomain = (text: string): Domain | undefined => {
  const host = URL.parse(`https://${text.trim()}`)?.hostname.replace(/\.$/u, "");
  return host !== undefined && isDomain(host) ? host : undefined;
};

const isDomain = (host: string): host is Domain => dottedNameWithoutIpAddress.test(host);

const dottedNameWithoutIpAddress = /^(?:[^.]+\.)+[a-z][^.]*$/u;
