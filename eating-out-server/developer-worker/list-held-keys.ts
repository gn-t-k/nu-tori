export type KeyName = "stop" | "grow";
export type ConfiguredKeys = Record<KeyName, string | undefined>;

// 渡された鍵と合う鍵の名前を返す。置かれていない鍵は、誰にも合わない
export const listHeldKeys = async (
  request: Request,
  configured: ConfiguredKeys,
): Promise<KeyName[]> => {
  const given = /^Bearer (.+)$/u.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (given === undefined) return [];
  const [holdsStop, holdsGrow] = await Promise.all([
    isSameKey(given, configured.stop),
    isSameKey(given, configured.grow),
  ]);
  return [...(holdsStop ? ["stop" as const] : []), ...(holdsGrow ? ["grow" as const] : [])];
};

// 長さの違いも時間に出ないよう、ハッシュにしてから比べる
const isSameKey = async (given: string, configured: string | undefined): Promise<boolean> => {
  if (configured === undefined || configured === "") return false;
  const [a, b] = await Promise.all([digest(given), digest(configured)]);
  return crypto.subtle.timingSafeEqual(a, b);
};

const digest = (key: string): Promise<ArrayBuffer> =>
  crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
