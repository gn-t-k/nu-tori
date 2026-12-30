import { Buffer } from "node:buffer";
import { z } from "zod";
import { type AiBlock, type AiReply, type AiRequest, callTool, text } from "./answer-as-ai";

export type ResearchAi = {
  // 探す AI の、1回ごとの道具の使い方
  turns: AiBlock[][];
  usage: NonNullable<AiReply["usage"]>;
  read: (lines: string, isCorrecting: boolean) => WrittenDish[];
  requests: AiRequest[];
  think: (request: AiRequest) => AiReply;
};

export type WrittenDish = { name: string; size?: string; kcal: string };

export const createResearchAi = (turns: AiBlock[][]): ResearchAi => {
  const ai: ResearchAi = {
    turns,
    usage: {},
    read: readDishes,
    requests: [],
    think: (request) => {
      ai.requests.push(request);
      const { usage } = ai;
      if (request.tools === undefined) return { usage, content: [text(writeRows(request, ai))] };
      const turn = request.messages.filter(({ role }) => role === "assistant").length;
      return { usage, stopReason: "tool_use", content: ai.turns[turn] ?? [finish] };
    },
  };
  return ai;
};

const finish = callTool("finish", { result: "chosen" });

const writeRows = ({ messages }: AiRequest, { read }: ResearchAi): string => {
  const blocks = messages.flatMap(({ content }) => (typeof content === "string" ? [] : content));
  const isCorrecting = blocks.filter(({ type }) => type === "text").length > 1;
  const rows = [...readImages(blocks), ...readTexts(blocks)].flatMap(({ page, lines }) =>
    read(lines, isCorrecting).map((dish) => ({ page, ...emptyRow, ...dish })),
  );
  return JSON.stringify({ rows });
};

type NumberedPage = { page: number; lines: string };

const readTexts = (blocks: readonly Record<string, unknown>[]): NumberedPage[] =>
  [...String(blocks[0]?.["text"]).matchAll(/<page number="(\d+)"[^\n]*\n(.*?)<\/page>/gsu)].map(
    ([, page = "", lines = ""]) => ({ page: Number(page), lines }),
  );

// 見本の画像の中身は、画像に写っている文そのもの
const readImages = ([image, instruction]: readonly Record<string, unknown>[]): NumberedPage[] => {
  const { data, success } = imageSchema.safeParse(image);
  if (!success) return [];
  return [
    {
      page: Number(/page の番号は (\d+)/u.exec(String(instruction?.["text"]))?.[1]),
      lines: Buffer.from(data.source.data, "base64").toString(),
    },
  ];
};

const imageSchema = z.object({ type: z.literal("image"), source: z.object({ data: z.string() }) });

const emptyRow = { isTakeoutOnly: false, section: "", size: "", p: "", f: "", c: "", salt: "" };

// 「見本丼 エネルギー 620kcal」のように、品名のあとに kcal が続く見本のページを読む
export const readDishes = (lines: string): WrittenDish[] =>
  [...lines.matchAll(/(見本\S+)\s+(?:エネルギー\s+)?(\d+)kcal/gu)].map(
    ([, name = "", kcal = ""]) => ({ name, kcal }),
  );
