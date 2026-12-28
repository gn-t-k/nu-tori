import type { PersonalNote } from "../../../../personal-note/domain/personal-note";

export type NoteSentence = { note: PersonalNote; position: number; text: string };

export type SentenceEdit = { position: number; text: string | undefined };

// 長い文の全体を書き直させると、ほかのところを落としたり言い換えたりした
export const listNoteSentences = (notes: readonly PersonalNote[]): NoteSentence[] =>
  notes.flatMap((note) =>
    splitIntoSentences(note.body).flatMap(({ text }, position) =>
      text === "" ? [] : [{ note, position, text }],
    ),
  );

export const editNoteSentences = (body: string, edits: readonly SentenceEdit[]): string =>
  splitIntoLines(body)
    .map((line) => {
      const edited = line.map((sentence) => ({
        ...sentence,
        edit: edits.find(({ position }) => position === sentence.position),
      }));
      const isRemoved = edited.every(
        ({ text, edit }) => text === "" || (edit !== undefined && edit.text === undefined),
      );
      return isRemoved && edited.some(({ edit }) => edit !== undefined)
        ? ""
        : edited
            .map(({ edit, ...sentence }, index) =>
              edit === undefined
                ? `${sentence.marker}${sentence.text}${sentence.ending}`
                : edit.text === undefined
                  ? `${index === 0 ? sentence.marker : ""}${sentence.ending.replace(/^[^\n]*/u, "")}`
                  : rewriteSentence(sentence, edit.text),
            )
            .join("");
    })
    .join("")
    .trim();

const rewriteSentence = ({ marker, ending }: SentenceParts, text: string): string =>
  `${marker}${/[。！？!?]/u.test(ending) ? text.replace(/[。！？!?\s]+$/u, "") : text}${ending}`;

type SentenceParts = { marker: string; text: string; ending: string };

const splitIntoSentences = (body: string): SentenceParts[] =>
  body.split(/(?<=[。！？!?\n])(?![。！？!?\n])/u).map((sentence) => {
    const marker = /^\s*(?:[-*]\s+|[・•]\s*|\d+[.．)）](?!\d)\s*)?/u.exec(sentence)?.[0] ?? "";
    const ending = /[。！？!?\s]*$/u.exec(sentence.slice(marker.length))?.[0] ?? "";
    return {
      marker,
      text: sentence.slice(marker.length, sentence.length - ending.length),
      ending,
    };
  });

const splitIntoLines = (body: string): (SentenceParts & { position: number })[][] =>
  splitIntoSentences(body).reduce<(SentenceParts & { position: number })[][]>(
    (lines, sentence, position) => {
      const line = lines.at(-1);
      const positioned = { ...sentence, position };
      return line === undefined || line.at(-1)?.ending.includes("\n") === true
        ? [...lines, [positioned]]
        : [...lines.slice(0, -1), [...line, positioned]];
    },
    [],
  );
