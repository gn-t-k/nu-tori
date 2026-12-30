import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { OpenedPage, PageContent } from "../../../source-worker/opened-page";
import { isRememberedRow } from "../../domain/check-menu-rows";
import { composeCorrections } from "../../domain/compose-corrections";
import { composeReadingChunks, type ReadingChunk } from "../../domain/compose-reading-chunks";
import { judgeReadRows, type PageJudgement } from "../../domain/judge-read-rows";
import { keepRowsReadTwice } from "../../domain/keep-rows-read-twice";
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

type NumberedRow = { page: number; row: MenuRow };
type AskAll = (requests: readonly Request[]) => R.ResultAsync<NumberedRow[][], ReadingHalt>;

// 断られたり途中で切れたりした答えは、行が無かったものとして、ほかの束を読み続ける
const toRows = (answer: AiAnswer<WrittenRow[]>): R.Result<NumberedRow[], ReadingHalt> =>
  match(answer)
    .returnType<R.Result<NumberedRow[], ReadingHalt>>()
    .with({ result: "answered" }, ({ value }) =>
      R.succeed(value.flatMap((written) => parseWrittenRow(written) ?? [])),
    )
    .with({ result: "unusable" }, ({ errorType }) => {
      reportFailedAnswer(errorType);
      return R.succeed([]);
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
        answers.flatMap((rows, index) => {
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
): R.ResultAsync<Map<number, Reading>, ReadingHalt> =>
  R.pipe(
    askAll(
      pages.flatMap(({ position, mediaType, bytes }) => {
        const request: Request = { source: { kind: "image", page: position, mediaType, bytes } };
        return [request, request];
      }),
    ),
    R.map(
      (answers) =>
        new Map(
          pages.map(({ position }, index) => {
            const [first = [], second = []] = answers
              .slice(index * 2, index * 2 + 2)
              .map((rows) => rows.map(({ row }) => row));
            const rows = keepRowsReadTwice(first, second);
            return [
              position,
              rows.length > 0
                ? { failureReason: null, rows, rejectedRows: [] }
                : toUnread(first.length > 0 ? "value_rejected" : "unreadable"),
            ];
          }),
        ),
    ),
  );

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
