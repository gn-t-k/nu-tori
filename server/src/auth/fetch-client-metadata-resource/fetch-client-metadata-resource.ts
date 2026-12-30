const allowedHosts = new Set(["claude.ai", "chatgpt.com"]);

export const isAllowedClientMetadataUrl = (url: string): boolean => {
  const parsed = URL.parse(url);
  return parsed !== null && parsed.protocol === "https:" && allowedHosts.has(parsed.host);
};

// 要求に書かれた URL をサーバーが取りに行くので、つなぐ相手のホストだけにし、別のホストへ回されないようリダイレクトも追わない。Workers の fetch では、名前を引いた先の IP を確かめて固定することができない。大きさと時間は @better-auth/cimd が止める
export const fetchClientMetadataResource: typeof fetch = async (input, init) => {
  const request = new Request(input, { ...init, redirect: "manual" });
  if (!isAllowedClientMetadataUrl(request.url)) {
    throw new Error("許していないホストのメタデータを取りに行こうとした");
  }
  return fetch(request);
};
