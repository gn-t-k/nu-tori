import { createContext } from "hono/jsx";

// hono/jsx は文書の順に書き出すので、main の中のバッジが足より先に印を付ける
export const AppStoreBadgePlacement = createContext<{ placed: boolean } | undefined>(undefined);
