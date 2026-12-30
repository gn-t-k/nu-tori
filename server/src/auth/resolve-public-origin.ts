// OAuth の issuer と resource は文字列の一致で比べられるので、http で届いた要求でも同じ値にする。http のままにするのは手元（ループバック）だけ
export const resolvePublicOrigin = (requestUrl: string): string => {
  const { host, hostname, protocol } = new URL(requestUrl);
  const isLoopback = hostname === "localhost" || hostname === "127.0.0.1";
  return `${isLoopback ? protocol : "https:"}//${host}`;
};
