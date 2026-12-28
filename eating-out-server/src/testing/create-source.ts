import { type Domain, parseDomain } from "../domain/parse-domain";
import { type OfficialUrl, parseOfficialUrl } from "../domain/parse-official-url";

export const createSource = (text: string): { url: OfficialUrl; domains: [Domain] } => {
  const domain = parseDomain(new URL(text).hostname);
  const url = domain && parseOfficialUrl(text, { domains: [domain] });
  if (domain === undefined || url === undefined) throw new Error(`公式の URL ではない: ${text}`);
  return { url, domains: [domain] };
};
