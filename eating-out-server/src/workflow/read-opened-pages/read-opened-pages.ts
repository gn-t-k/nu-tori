import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { OpenedPage, PageContent } from "../../../source-worker/opened-page";
import { isRememberedRow } from "../../domain/check-menu-rows";
import { composeCorrections } from "../../domain/compose-corrections";
import { composeReadingChunks, type ReadingChunk } from "../../domain/compose-reading-chunks";
import { judgeReadRows, type PageJudgement } from "../../domain/judge-read-rows";
import { findImageRows, type ImageReading } from "../../domain/find-image-rows";
import type { ImageRow } from "../../domain/image-row";
import { mapConcurrently } from "../../domain/map-concurrently";
import type { AiAnswer, ReadingRequest } from "../../domain/menu-researcher";
import type { MenuRow } from "../../domain/menu-row";
import { parseWrittenRow, type WrittenRow } from "../../domain/parse-written-row";
import type { SourceFailure } from "../../domain/registration";
import { toMaterial } from "../../domain/to-material";
import type { PageReading } from "../../durable-object/save-page-readings";
import { reportFailedAnswer } from "../report-failed-answer";

type PageToRead = { position: number; page: OpenedPage };

type Request = Omit<ReadingRequest, "shopName">;

type ReadingHalt = Extract<AiAnswer<never>, { result: "stopped" | "failed" }>;

type Reading = Pick<PageReading, "failureReason" | "rows" | "rejectedRows">;

type TextPage = Exclude<PageContent, { kind: "image" }> & { position: number; title: string };
type ImagePage = Extract<PageContent, { kind: "image" }> & { position: number };

export const readOpenedPages = async (
  pages: readonly PageToRead[],
  { readRows, now }: { readRows: (request: Request) => Promise<AiAnswer<WrittenRow[]>>; now: Date },
): R.ResultAsync<PageReading[], ReadingHalt> => {
  const texts: TextPage[] = [];
  const images: ImagePage[] = [];
  for (const { position, page } of pages) {
    if (page.result === "failed") continue;
    const { title, content } = page;
    if (content.kind === "image") images.push({ position, ...content });
    else texts.push({ position, title, ...content });
  }
  const askAll: AskAll = async (requests) =>
    R.sequence(
      await mapConcurrently(requests, {
        limit: maximumConcurrentCalls,
        map: async (request) => toRows(await readRows(request)),
      }),
    );
  return R.pipe(
    R.do(),
    R.bind("fromTexts", () => readTextPages(texts, askAll, now)),
    R.bind("fromImages", () => readImagePages(images, askAll)),
    R.map(({ fromTexts, fromImages }) =>
      pages.map(({ position, page }) =>
        page.result === "failed"
          ? { position, contentHash: null, ...toUnread(toMissReason(page.failure)) }
          : {
              position,
              contentHash: page.contentHash,
              ...(fromTexts.get(position) ?? fromImages.get(position) ?? toUnread("unreadable")),
            },
      ),
    ),
  );
};

const maximumConcurrentCalls = 4;

type NumberedRow = { page: number; row: ImageRow };
// 断られたり途中で切れたりした答えは undefined
type Answered = NumberedRow[] | undefined;
type AskAll = (requests: readonly Request[]) => R.ResultAsync<Answered[], ReadingHalt>;

const toRows = (answer: AiAnswer<WrittenRow[]>): R.Result<Answered, ReadingHalt> =>
  match(answer)
    .returnType<R.Result<Answered, ReadingHalt>>()
    .with({ result: "answered" }, ({ value }) =>
      R.succeed(
        value.flatMap((written) => {
          const parsed = parseWrittenRow(written);
          if (parsed === undefined) return [];
          const { isTakeoutOnly = false } = written;
          return [{ page: parsed.page, row: { ...parsed.row, isTakeoutOnly } }];
        }),
      ),
    )
    .with({ result: "unusable" }, ({ errorType }) => {
      reportFailedAnswer(errorType);
      return R.succeed(undefined);
    })
    .with({ result: "stopped" }, { result: "failed" }, (halt) => R.fail(halt))
    .exhaustive();

const readTextPages = async (
  pages: readonly TextPage[],
  askAll: AskAll,
  now: Date,
): R.ResultAsync<Map<number, Reading>, ReadingHalt> => {
  const chunks = composeReadingChunks(
    pages.map(({ position, title, lines }) => ({
      page: position,
      title,
      lines: lines.map(({ text }) => text),
    })),
  );
  const askChunks = (requests: readonly { chunk: ReadingChunk; corrections?: string }[]) =>
    R.pipe(
      askAll(
        requests.map(({ chunk, corrections }) => ({
          source: { kind: "text", text: chunk.text },
          ...(corrections === undefined ? {} : { corrections }),
        })),
      ),
      R.map((answers) =>
        answers.flatMap((rows = [], index) => {
          const chunk = requests[index]?.chunk;
          return rows.flatMap((row) =>
            chunk?.pages.includes(row.page) === true ? [{ ...row, chunk }] : [],
          );
        }),
      ),
    );
  return R.pipe(
    askChunks(chunks.map((chunk) => ({ chunk }))),
    R.andThen(async (written) => {
      const judged = new Map(
        pages.map((page) => [page.position, judgePage(page, listRows(written, page), now)]),
      );
      const writtenRows = Map.groupBy(written, ({ chunk }) => chunk);
      const requests = chunks.flatMap((chunk) => {
        const corrections = composeCorrectionsOf(chunk, judged, writtenRows.get(chunk) ?? []);
        return corrections === undefined ? [] : [{ chunk, corrections }];
      });
      return R.pipe(
        askChunks(requests),
        R.map(
          (rewritten) =>
            new Map(
              pages.map((page) => {
                const first = judged.get(page.position);
                const last =
                  first?.canBeRewritten === true
                    ? judgePage(page, [...first.rows, ...listRows(rewritten, page)], now)
                    : first;
                const isWorsened = first?.isRefused === false && last?.isRefused !== false;
                return [page.position, toReading(isWorsened ? first : last)];
              }),
            ),
        ),
      );
    }),
  );
};

const listRows = (rows: readonly NumberedRow[], { position }: TextPage): MenuRow[] =>
  rows.flatMap(({ page, row }) => (page === position ? [row] : []));

const judgePage = (
  { title, lines }: TextPage,
  [first, ...rest]: readonly MenuRow[],
  now: Date,
): PageJudgement | undefined =>
  first === undefined ? undefined : judgeReadRows([first, ...rest], { title, lines }, now);

const composeCorrectionsOf = (
  { pages, text }: ReadingChunk,
  judged: ReadonlyMap<number, PageJudgement | undefined>,
  writtenRows: readonly NumberedRow[],
): string | undefined => {
  const judgements = pages.flatMap((page) => {
    const judgement = judged.get(page);
    return judgement?.canBeRewritten === true ? [{ page, ...judgement }] : [];
  });
  const material = removeSpaces(text);
  const writtenKeys = new Set(writtenRows.map(({ row }) => toRowKey(row)));
  return composeCorrections(
    judgements.flatMap(({ page, rejectedRows }) =>
      rejectedRows
        .filter(({ row }) => writtenKeys.has(toRowKey(row)))
        .map((rejected) => ({ page, ...rejected })),
    ),
    judgements.flatMap(({ page, missingLines }) =>
      missingLines
        .filter((line) => material.includes(removeSpaces(toMaterial(line))))
        .map((line) => ({ page, line })),
    ),
  );
};

// 判定は、表に無い区分を空にして返す
const toRowKey = (row: MenuRow): string => JSON.stringify({ ...row, section: null });

const removeSpaces = (text: string): string => text.replaceAll(/\s/gu, "");

const readImagePages = async (
  pages: readonly ImagePage[],
  askAll: AskAll,
): R.ResultAsync<Map<number, Reading>, ReadingHalt> => {
  const longFiles = pages.filter(({ pageCount }) => pageCount > maximumPagesPerCall);
  const images = pages.filter(({ pageCount }) => pageCount <= maximumPagesPerCall);
  return R.pipe(
    askAll(images.flatMap((image) => [toRequest(image), toRequest(image)])),
    R.andThen(async (answers) =>
      R.pipe(
        R.sequence(
          await mapConcurrently(longFiles, {
            limit: 1,
            map: (file) => readLongFile(file, askAll),
          }),
        ),
        R.map(
          (readings) =>
            new Map([
              ...images.map((image, index): [number, Reading] => [
                image.position,
                toImageReading(image, [
                  { first: answers[index * 2], second: answers[index * 2 + 1] },
                ]),
              ]),
              ...longFiles.map((file, index): [number, Reading] => [
                file.position,
                readings[index] ?? toUnread("unreadable"),
              ]),
            ]),
        ),
      ),
    ),
  );
};

// 品の多い PDF を1回で書き出させると、答えが途中で切れるので、何枚かずつ読ませる
const readLongFile = async (
  file: ImagePage,
  askAll: AskAll,
): R.ResultAsync<Reading, ReadingHalt> => {
  if (file.pageCount > maximumPagesPerFile) return R.succeed(toUnread("unreadable"));
  const ranges = Array.from(
    { length: Math.ceil(file.pageCount / maximumPagesPerCall) },
    (_, index): PageRange => ({
      first: index * maximumPagesPerCall + 1,
      last: Math.min((index + 1) * maximumPagesPerCall, file.pageCount),
    }),
  );
  const requests = ranges.map((range) => toRequest(file, range));
  return R.pipe(
    // 先に1回だけ聞いて、残りの頼みが、同じ PDF をキャッシュから読めるようにする
    askInTurn([requests.slice(0, 1), requests.slice(1), requests], askAll),
    R.map(([opening = [], rest = [], second = []]) => {
      const first = [...opening, ...rest];
      return toImageReading(
        file,
        ranges.map((range, index) => ({ range, first: first[index], second: second[index] })),
      );
    }),
  );
};

// 使えない答えが1つでもあれば、その PDF は読めなかったことになるので、続きを頼まない
const askInTurn = async (
  turns: readonly (readonly Request[])[],
  askAll: AskAll,
): R.ResultAsync<readonly Answered[][], ReadingHalt> => {
  const [requests, ...later] = turns;
  if (requests === undefined) return R.succeed([]);
  return R.pipe(
    askAll(requests),
    R.andThen((answers) =>
      answers.includes(undefined)
        ? R.succeed([answers])
        : R.pipe(
            askInTurn(later, askAll),
            R.map((rest) => [answers, ...rest]),
          ),
    ),
  );
};

const maximumPagesPerCall = 3;
// 1回の入力が10万トークンを超えると、単価が5倍になる
const maximumPagesPerFile = 30;

type PageRange = { first: number; last: number };

const toRequest = (
  { kind, mediaType, bytes, pageCount, position }: ImagePage,
  pagesToRead?: PageRange,
): Request => ({
  source: {
    kind,
    mediaType,
    bytes,
    pageCount,
    page: position,
    ...(pagesToRead === undefined ? {} : { pagesToRead }),
  },
});

const toImageReading = (
  { linesByPage }: ImagePage,
  answers: readonly { range?: PageRange; first: Answered; second: Answered }[],
): Reading => {
  const readings = answers.flatMap(({ range, first, second }): ImageReading[] =>
    first === undefined || second === undefined
      ? []
      : [
          {
            first: first.map(({ row }) => row),
            second: second.map(({ row }) => row),
            lines: linesByPage.some((lines) => lines.length > 0)
              ? linesByPage.slice((range?.first ?? 1) - 1, range?.last).flat()
              : undefined,
          },
        ],
  );
  if (readings.length < answers.length) return toUnread("unreadable");
  const { rows, rejectedRows } = findImageRows(readings);
  if (rows.length > 0) return { failureReason: null, rows, rejectedRows };
  return toUnread(rejectedRows.length > 0 ? "value_rejected" : "unreadable");
};

const toReading = (judgement: PageJudgement | undefined): Reading => {
  if (judgement === undefined) return toUnread("unreadable");
  const { rows, rejectedRows, isRefused } = judgement;
  if (isRefused || rows.length === 0) return toUnread("value_rejected");
  return {
    failureReason: null,
    rows,
    rejectedRows: rejectedRows
      .map(({ row: { name, size }, reason }) => ({ name, size, reason }))
      .filter(isRememberedRow),
  };
};

const toUnread = (failureReason: NonNullable<Reading["failureReason"]>): Reading => ({
  failureReason,
  rows: [],
  rejectedRows: [],
});

const toMissReason = ({ reason }: SourceFailure): NonNullable<Reading["failureReason"]> =>
  reason === "source_error" || reason === "robots_unreachable" || reason === "stopped"
    ? "source_error"
    : "unreadable";
