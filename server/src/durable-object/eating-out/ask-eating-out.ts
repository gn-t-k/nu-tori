import type { z } from "zod";

export type EatingOutResponse<T> =
  | { result: "answered"; answer: T }
  | { result: "unreadable" | "timed_out" }
  | { result: "threw"; error: unknown };

// 別の Worker の型は、生成した Env に入らない。答えは外の値として受け、形を確かめて使う
export const askEatingOut = async <TSchema extends z.ZodType>(
  ask: () => Promise<unknown>,
  schema: TSchema,
  timeLimitMs: number,
): Promise<EatingOutResponse<z.output<TSchema>>> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      ask().then((answer): EatingOutResponse<z.output<TSchema>> => {
        const read = schema.safeParse(answer);
        return read.success ? { result: "answered", answer: read.data } : { result: "unreadable" };
      }),
      new Promise<EatingOutResponse<z.output<TSchema>>>((resolve) => {
        timer = setTimeout(() => resolve({ result: "timed_out" }), timeLimitMs);
      }),
    ]);
  } catch (error) {
    return { result: "threw", error };
  } finally {
    clearTimeout(timer);
  }
};

// 店と品の名前は記録の中身なので出さない。例外は、文に名前が入りうるので種類だけを出す（ADR-0017）
export const logEatingOutCall = (
  route: "eating_out_search" | "eating_out_menu",
  result: string,
  response: EatingOutResponse<unknown>,
  startedAt: number,
): void => {
  console.log({
    route,
    result,
    error: response.result === "threw" ? toErrorName(response.error) : undefined,
    durationMs: Date.now() - startedAt,
  });
};

const toErrorName = (error: unknown): string =>
  error instanceof Error ? error.name : typeof error;
